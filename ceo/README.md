# CEO bridge: Claude runs opencode on your PC through GitHub

You give Claude (in the browser) a goal. Claude plans it, writes tasks to this repo and pushes
them. A small runner on your PC pulls the tasks, has **opencode** do each one, and pushes back the
results with a report. Claude reviews the reports, sends fixes or next steps, and tells you when
the goal is met.

```
You ──goal──> Claude (CEO, browser)
                 │ pushes ceo/tasks/todo/*.md
                 ▼
              GitHub  <── pushes reports + changed files ──┐
                 │ pulls every 60 s                        │
                 ▼                                         │
              runner.py on your PC ──> opencode (DeepSeek) ┘
```

## Setup on the PC (once)
You need Git, Python and opencode installed.

**Easy way:** open opencode in the folder where you keep projects and paste:
> Clone https://github.com/emiliaanna01/my-first.git (or use the my-first folder if it is already
> here), check out the branch claude/friendly-cerf-x5ro5z, then read ceo/OPENCODE_SETUP.md and
> follow it step by step.

opencode then does the steps below for you. **By hand:**

1. **Get the repo** (skip the clone if you already have it):
   ```bat
   git clone https://github.com/emiliaanna01/my-first.git
   cd my-first
   git checkout claude/friendly-cerf-x5ro5z
   ```
2. **Make sure git can push.** Run `git config user.name` and `git config user.email`. If they are
   empty, set them. The first push opens a GitHub sign-in window.
3. **Connect opencode to DeepSeek.** Run `opencode`, type `/connect`, pick DeepSeek and paste your
   API key there (it stays on your PC). Then run `opencode models` and note the DeepSeek model name,
   such as `deepseek/deepseek-chat`.
4. **Settings:** in the `ceo` folder, copy `.env.example` to `.env` and set `OPENCODE_MODEL` to that
   name. Keep `CEO_BRANCH` as the branch Claude gives you.
5. **Start it:** double-click `ceo\start_runner.bat`. Leave the window open; it checks GitHub every
   minute. Close the window to stop it.

The first task waiting is a smoke test (`001-smoke-test`). When the window says `DONE` and
`pushed to GitHub`, tell Claude "check the reports".

To handle the waiting tasks once and exit instead of watching: `python ceo\runner.py --once`.

## Folders
| Path | What |
|---|---|
| `tasks/todo/` | tasks waiting for the PC (Claude writes these) |
| `tasks/done/`, `tasks/failed/` | where the runner moves each task after it runs |
| `reports/` | one report per task: result, files changed, check output, opencode output |
| `workspace/` | default folder opencode works in |
| `PLAYBOOK.md` | how Claude plans, writes tasks and reviews |
| `BOARD.md` | goals and their status |

## Safety, read this
- **opencode runs unattended.** With `OPENCODE_AUTO=1` it runs commands and edits files on your PC
  without asking. The runner keeps it in the task's folder and only commits that folder, but
  opencode itself can still run any command. Run the bridge on a PC with no files you can't afford
  to lose, and keep your own backups.
- **Anyone who can push to this repo can run commands on your PC** while the runner is on. Don't add
  collaborators you don't trust.
- **This repo is public.** Tasks, reports and opencode's output are visible to anyone. Make the repo
  private (GitHub: Settings → General → Danger zone → Change visibility) before giving it real work,
  and never put keys or passwords in tasks.
- Files opencode changes **outside** the task folder are listed in the report but never committed.
