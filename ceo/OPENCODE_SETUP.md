# Setting up the CEO bridge (steps for opencode)

The user asked you to set up the bridge on this Windows PC. Do these steps in order. Tell the user
in plain, simple words what you are doing at each step. If a step fails, stop and tell the user
exactly what went wrong and what they need to do. Don't guess and don't skip steps.

## 1. Check the tools
Run `git --version` and `python --version`. If either is missing, stop and tell the user to
install it (Git: https://git-scm.com/download/win, Python: https://www.python.org/downloads/,
and tick "Add python.exe to PATH" during install).

## 2. Be on the right branch
In the `my-first` folder, run:
```
git fetch origin
git checkout claude/friendly-cerf-x5ro5z
git pull
```
If git says local changes would be overwritten, stop and show the user the list of files.
Don't delete or reset anything.

## 3. Find the DeepSeek model
Run `opencode models` and look for model names that start with `deepseek/`.
- Pick the general chat or coding model (for example one with `chat` or `coder` in its name).
  If there are several, choose the newest-looking one and tell the user which one you chose.
- If there is no `deepseek/` model, stop and tell the user: "Open opencode, type /connect,
  choose DeepSeek and paste your DeepSeek API key, then ask me to continue."

## 4. Write the settings file
Copy `ceo\.env.example` to `ceo\.env`, then in `ceo\.env` set:
- `CEO_BRANCH=claude/friendly-cerf-x5ro5z`
- `OPENCODE_MODEL=` the model from step 3

Leave the other lines as they are. Never put an API key in this file. `ceo\.env` is git-ignored,
so it stays on this PC. Don't commit it.

## 5. Check git can save and send work
- Run `git config user.name` and `git config user.email`. If either is empty, ask the user for the
  name and email they use on GitHub, then set them with `git config --global user.name "..."` and
  `git config --global user.email "..."`. Don't make them up.
- Run `git push --dry-run origin claude/friendly-cerf-x5ro5z`. If a GitHub sign-in window opens,
  tell the user to sign in. If it fails, show the error to the user and stop.

## 6. Switch on the runner in its own window
Don't run the runner inside your own shell, because it runs forever. Open it in a new window:
```
start "CEO runner" "<full path of the my-first folder>\ceo\start_runner.bat"
```
A new window opens, prints `CEO runner on branch claude/friendly-cerf-x5ro5z`, and within a minute
starts task `001-smoke-test`.

## 7. Tell the user what to do next
Tell the user:
- "The runner window is open. Leave it open. It checks GitHub every minute for new tasks from Claude."
- "When it shows DONE (or FAILED) and 'pushed to GitHub', go back to Claude and say: check the reports."
- "To stop it, close that window. To start it again later, double-click ceo\start_runner.bat."
