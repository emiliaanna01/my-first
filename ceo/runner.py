"""CEO bridge runner: lets Claude (the CEO, in the browser) give work to opencode on this PC.

How it works:
  1. Claude writes task files to ceo/tasks/todo/ and pushes them to GitHub.
  2. This runner pulls the branch, hands each task to `opencode run` in the
     task's folder, then runs the task's check command (if it has one).
  3. It writes a report to ceo/reports/, moves the task to done/ or failed/,
     commits only the task's folder plus ceo/tasks and ceo/reports, and pushes.
  4. Claude reads the reports, reviews the work and writes the next tasks.

Run it with start_runner.bat (watches the branch every POLL_SECONDS) or
`python runner.py --once` (handles the waiting tasks, then exits).

Settings live in ceo/.env (KEY=value per line, git-ignored); see .env.example.
Only Python's standard library is used.
"""

import datetime
import os
import pathlib
import re
import shutil
import signal
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent

ENV_FILE = HERE / ".env"
if ENV_FILE.exists():
    for raw in ENV_FILE.read_text(encoding="utf-8").splitlines():
        key, sep, value = raw.strip().partition("=")
        if sep and not key.startswith("#"):
            os.environ.setdefault(key.strip(), value.strip().strip('"'))

BRANCH = os.environ.get("CEO_BRANCH", "").strip()  # empty = the branch checked out now
MODEL = os.environ.get("OPENCODE_MODEL", "").strip()  # e.g. deepseek/deepseek-chat; empty = opencode's default
AUTO_APPROVE = os.environ.get("OPENCODE_AUTO", "1").strip() == "1"  # --auto: no permission prompts
POLL_SECONDS = int(os.environ.get("POLL_SECONDS", "60"))
DEFAULT_TIMEOUT_MIN = int(os.environ.get("TASK_TIMEOUT_MIN", "30"))
CHECK_TIMEOUT_MIN = int(os.environ.get("CHECK_TIMEOUT_MIN", "10"))
OUTPUT_LIMIT = 12000  # characters of each output kept in a report (the end is kept)

TASKS = HERE / "tasks"
TODO, DONE, FAILED = TASKS / "todo", TASKS / "done", TASKS / "failed"
REPORTS = HERE / "reports"
RUNS = HERE / ".runs"  # prompt files handed to opencode (git-ignored)

WORKER_RULES = """\
You are a worker for a project run by a lead agent who reviews everything you do.
Rules:
- Work only inside the current folder: {workdir}
- Do not run git commit, git push or any other git command that changes history; the runner commits for you.
- Never print, store or commit API keys, passwords or other secrets.
- If something blocks you, stop and say exactly what is blocking you instead of guessing.
- Finish with a short summary: what you did, which files you changed, how you checked it, what is left.

The task:
"""


class GitError(RuntimeError):
    pass


def log(msg):
    print(f"[{datetime.datetime.now():%H:%M:%S}] {msg}", flush=True)


def git(*args, check=True):
    proc = subprocess.run(
        ["git", *args], cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace"
    )
    if check and proc.returncode != 0:
        raise GitError(f"git {' '.join(args)} failed:\n{proc.stdout}{proc.stderr}".strip())
    return proc.stdout.strip()


def current_branch():
    return BRANCH or git("rev-parse", "--abbrev-ref", "HEAD")


def pull_rebase(branch):
    """Put our commits on top of GitHub's. Git's folder-rename guessing is off: moving the last task
    out of todo/ must not make git move Claude's new tasks into done/."""
    proc = subprocess.run(
        ["git", "-c", "merge.directoryRenames=false", "pull", "--rebase", "--autostash", "origin", branch],
        cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
    if proc.returncode != 0:
        git("rebase", "--abort", check=False)
        raise GitError(f"git pull --rebase failed (nothing lost, will retry):\n{proc.stdout}{proc.stderr}".strip())


def sync(branch):
    """Bring the local branch up to date with GitHub and push anything a failed round left behind."""
    if git("rev-parse", "--abbrev-ref", "HEAD") != branch:
        git("checkout", branch)
    pull_rebase(branch)
    if git("rev-list", "--count", f"origin/{branch}..HEAD") != "0":
        push(branch)


def push(branch):
    for attempt in range(3):
        proc = subprocess.run(["git", "push", "origin", branch], cwd=ROOT, capture_output=True, text=True)
        if proc.returncode == 0:
            return
        # Claude may have pushed new tasks meanwhile: replay our commit on top, then retry.
        pull_rebase(branch)
        time.sleep(2 * (attempt + 1))
    raise GitError(f"could not push {branch} after 3 tries:\n{proc.stderr}")


def parse_task(path):
    """Read a task file: front matter between --- lines (key: value), then the task text."""
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    meta, body = {}, text
    match = re.match(r"^---\n(.*?)\n---\n?(.*)$", text, re.DOTALL)
    if match:
        for line in match.group(1).splitlines():
            key, sep, value = line.partition(":")
            if sep and key.strip():
                meta[key.strip().lower()] = value.strip()
        body = match.group(2)
    return meta, body.strip()


def resolve_workdir(meta):
    """The task's folder, which must be inside this repository."""
    workdir = (ROOT / meta.get("workdir", "ceo/workspace")).resolve()
    if workdir != ROOT and ROOT not in workdir.parents:
        raise ValueError(f"workdir {meta.get('workdir')!r} is outside the repository")
    workdir.mkdir(parents=True, exist_ok=True)
    return workdir


def kill_tree(proc):
    if os.name == "nt":
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(proc.pid)], capture_output=True)
    else:
        try:
            os.killpg(proc.pid, signal.SIGKILL)
        except ProcessLookupError:
            pass


def run_proc(cmd, cwd, timeout_s, shell=False):
    """Run a command, return (exit code, combined output, timed out)."""
    kwargs = {"start_new_session": True} if os.name != "nt" else {}
    proc = subprocess.Popen(
        cmd, cwd=cwd, shell=shell, stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
        stdin=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace", **kwargs,
    )
    try:
        out, _ = proc.communicate(timeout=timeout_s)
        return proc.returncode, out, False
    except subprocess.TimeoutExpired:
        kill_tree(proc)
        out, _ = proc.communicate()
        return proc.returncode, out, True


def tail(text, limit=OUTPUT_LIMIT):
    text = (text or "").strip()
    return text if len(text) <= limit else "[... earlier output cut ...]\n" + text[-limit:]


def fence(text):
    return "~~~~text\n" + (text or "(no output)") + "\n~~~~"


def changed_files():
    """Paths git sees as changed or new, relative to the repo root."""
    files = []
    for line in git("status", "--porcelain", "--untracked-files=all").splitlines():
        path = line[3:].split(" -> ")[-1].strip().strip('"')
        files.append(path)
    return files


def run_task(path):
    meta, body = parse_task(path)
    title = meta.get("title") or path.stem
    started = datetime.datetime.now()
    log(f"Task {path.name}: {title}")

    rel_workdir, oc = "", None
    lines_out = []
    try:
        workdir = resolve_workdir(meta)
        rel_workdir = workdir.relative_to(ROOT).as_posix() or "."
        exe = shutil.which("opencode")
        if not exe:
            raise RuntimeError("opencode is not on PATH. Install it with: npm install -g opencode-ai")

        before = set(changed_files())
        RUNS.mkdir(exist_ok=True)
        prompt_file = RUNS / f"{path.stem}-prompt.md"
        prompt_file.write_text(WORKER_RULES.format(workdir=rel_workdir) + body + "\n", encoding="utf-8")

        cmd = [exe, "run"]
        if MODEL or meta.get("model"):
            cmd += ["--model", meta.get("model") or MODEL]
        if AUTO_APPROVE:
            cmd.append("--auto")
        cmd += ["--file", str(prompt_file), "Carry out the task in the attached file."]
        timeout_min = int(meta.get("timeout_min") or DEFAULT_TIMEOUT_MIN)
        log(f"  opencode working in {rel_workdir} (up to {timeout_min} min)...")
        oc = run_proc(cmd, workdir, timeout_min * 60)

        check = meta.get("check", "")
        ck = None
        if check and not oc[2]:
            log(f"  check: {check}")
            ck = run_proc(check, workdir, CHECK_TIMEOUT_MIN * 60, shell=True)

        ok = oc[0] == 0 and not oc[2] and (ck is None or (ck[0] == 0 and not ck[2]))
        new_changes = [f for f in changed_files() if f not in before]
        inside = [f for f in new_changes if rel_workdir == "." or f == rel_workdir or f.startswith(rel_workdir + "/")]
        outside = [f for f in new_changes if f not in inside and not f.startswith("ceo/.runs/")]

        lines_out += [
            f"- **opencode exit code:** {oc[0]}" + (" (stopped: took longer than the time limit)" if oc[2] else ""),
            f"- **Check:** `{check}` → exit code {ck[0]}" + (" (timed out)" if ck[2] else "") if ck
            else ("- **Check:** skipped, opencode timed out" if check else "- **Check:** none given"),
            "",
            "## Files changed in the task folder",
            "\n".join(f"- `{f}`" for f in inside) or "None.",
        ]
        if outside:
            lines_out += ["", "## Changed outside the task folder (NOT committed, left on the PC)",
                          "\n".join(f"- `{f}`" for f in outside)]
        if ck:
            lines_out += ["", "## Check output", fence(tail(ck[1]))]
        lines_out += ["", "## opencode output", fence(tail(oc[1]))]
    except Exception as exc:  # a bad task must not stop the runner
        ok = False
        lines_out += [f"- **Runner error:** {exc}"]
        if oc:
            lines_out += ["", "## opencode output", fence(tail(oc[1]))]

    finished = datetime.datetime.now()
    status = "done" if ok else "failed"
    report = "\n".join([
        f"# Report: {title}",
        "",
        f"- **Task file:** `ceo/tasks/{status}/{path.name}`",
        f"- **Result:** {status.upper()}",
        f"- **Folder:** `{rel_workdir or meta.get('workdir', '?')}`",
        f"- **Ran:** {started:%Y-%m-%d %H:%M} to {finished:%H:%M} ({(finished - started).seconds // 60} min)",
        *lines_out,
        "",
    ])
    REPORTS.mkdir(exist_ok=True)
    (REPORTS / path.name).write_text(report, encoding="utf-8")
    dest = (DONE if ok else FAILED) / path.name
    dest.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(path), str(dest))
    log(f"  {status.upper()}; report at ceo/reports/{path.name}")
    return status, title, rel_workdir


def commit(status, title, rel_workdir, branch, name):
    paths = ["ceo/tasks", "ceo/reports"] + ([rel_workdir] if rel_workdir and rel_workdir != "." else [])
    git("add", "-A", "--", *paths)
    if not git("diff", "--cached", "--name-only"):
        return
    git("commit", "-m", f"ceo: {name} {status}: {title}")
    push(branch)
    log("  pushed to GitHub")


def handle_waiting(branch):
    sync(branch)
    tasks = sorted(p for p in TODO.glob("*.md") if p.name.lower() != "readme.md") if TODO.exists() else []
    for path in tasks:
        status, title, rel_workdir = run_task(path)
        commit(status, title, rel_workdir, branch, path.stem)
    return len(tasks)


def main():
    once = "--once" in sys.argv
    branch = current_branch()
    log(f"CEO runner on branch {branch} in {ROOT}")
    log(f"Model: {MODEL or 'opencode default'}; auto-approve: {'on' if AUTO_APPROVE else 'off'}")
    while True:
        try:
            if handle_waiting(branch) == 0 and once:
                log("No tasks waiting.")
        except GitError as exc:
            log(f"Git problem, will retry next round:\n{exc}")
        if once:
            return
        time.sleep(POLL_SECONDS)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        log("Stopped.")
