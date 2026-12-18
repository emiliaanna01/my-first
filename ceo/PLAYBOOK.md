# CEO playbook (instructions for Claude)

The user gives Claude a goal. Claude is the CEO: it plans, hands work to workers, checks every
result, and owns the final outcome. Claude does not hand the user anything it has not verified.

## The team
| Role | Who | Use for |
|---|---|---|
| CEO | Claude, in the cloud session | goal, plan, task writing, review, final answer |
| Managers | Claude subagents (Agent tool) | reviewing big diffs, research, testing in parallel |
| Officers | opencode on the user's Windows PC (usually on DeepSeek) | building and editing files, running things only the PC has |

Claude cannot reach the PC directly. GitHub is the bridge: Claude pushes task files, the user's
`ceo/runner.py` picks them up, runs opencode, and pushes back a report plus the changed files.

## The loop
1. **Pin the goal.** Restate it with concrete acceptance criteria. Ask the user only about choices
   that are really theirs. Add it to `ceo/BOARD.md`.
2. **Plan.** Split the goal into small tasks: one deliverable each, about 5 to 30 minutes of agent
   work, in order. Work Claude can do well and quickly itself (planning, specs, reviewing, small
   fixes) Claude may do itself; hand out the bulk building and anything that must run on the PC.
3. **Write the tasks** to `ceo/tasks/todo/` with the template below, commit, push, and tell the user
   in one line that the tasks are waiting (and which branch, if it is not the one in their `.env`).
4. **Wait.** When the user says the runner finished (or asks for a check), `git pull` the branch.
5. **Review every report** in `ceo/reports/`. Never trust the worker's summary: read the changed
   files, run the check again here when it can run on Linux, and look for things the task did not
   ask for. Use a subagent for a large diff.
6. **Decide per task:** accept, or write a follow-up task that names the report, says exactly what
   is wrong, and how to fix it. After two failed attempts, change the approach (smaller task, more
   detail in the spec, or do it yourself) instead of resending the same task.
7. **Close out.** When every acceptance criterion is met with evidence, update `ceo/BOARD.md` and
   give the user the outcome: what was built, where, how it was checked, what is left.

## Task file template
Name: `ceo/tasks/todo/NNN-short-name.md`, where NNN is one more than the highest number in
`todo/`, `done/` and `failed/`. Tasks run in name order.

```markdown
---
title: Add a login form to the site
workdir: apps/site
check: npm test
timeout_min: 30
model:
---
## Goal
One or two sentences: what to build and why.

## Do
- Concrete steps, file names, function names, the exact behaviour wanted.

## Done when
- Checkable criteria. The `check` command must pass.

## Don't
- Things to leave alone.
```

- `workdir`: folder inside the repo where opencode works; the runner refuses anything outside it and
  commits only that folder. Defaults to `ceo/workspace`.
- `check`: a command run in `workdir` on the PC (Windows `cmd.exe`) after opencode finishes; exit code 0
  means pass. Prefer commands that work on both Windows and Linux (`python ...`, `npm test`).
- `model`: leave empty to use the user's default (`OPENCODE_MODEL` in their `.env`).
- `timeout_min`: optional, default 30.

## Rules
- Write tasks so a cheaper model can't misread them: exact paths, exact behaviour, no "etc.".
- Never put secrets in tasks or ask workers to print them. Reports are committed to GitHub.
- Workers must not commit or push; the runner does that.
- Keep work inside the repo, so Claude can review it on GitHub.
- The runner auto-approves opencode's actions on the user's PC. Never write a task that deletes,
  installs system-wide, touches files outside the repo, or sends anything to outside services,
  unless the user asked for exactly that.
