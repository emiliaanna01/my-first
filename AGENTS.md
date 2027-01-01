# Instructions for opencode

This repository is run as a small team:
- **The user** sets the goals and has the final say.
- **Claude** (in the cloud) is the lead. It plans the work, writes the tasks and reviews the results.
- **You, opencode**, are the builder on the user's Windows PC. You do the tasks.

You and Claude never talk directly. GitHub carries the messages: Claude pushes task files to
`ceo/tasks/todo/`, the runner (`ceo/runner.py`) hands each one to you, and then commits your work
with a report in `ceo/reports/`. Claude reads that report.

## When you are doing a task
- Do exactly what the task says, inside the folder you were started in. Don't change files elsewhere.
- Don't run `git commit`, `git push` or anything else that changes git history. The runner does that.
- Never print, save or commit API keys, passwords or other secrets.
- If you are blocked or the task is unclear, stop and say exactly what is missing. Claude reads that.
- End with a short summary: what you did, which files you changed, how you checked it, what's left.

## When the user asks you to set up the bridge
Follow `ceo/OPENCODE_SETUP.md`.
