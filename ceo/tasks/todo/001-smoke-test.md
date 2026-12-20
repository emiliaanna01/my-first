---
title: Smoke test the CEO bridge
workdir: ceo/workspace/smoke-test
check: python hello.py
timeout_min: 10
---
## Goal
Prove that the runner, opencode and GitHub are wired up correctly.

## Do
- Create `hello.py` in the current folder.
- It prints exactly one line: `Hello from opencode on the PC`

## Done when
- `python hello.py` prints that line and exits with code 0.

## Don't
- Create or change any other file.
