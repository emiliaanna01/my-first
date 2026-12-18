# Command Center Days Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give tasks a day and a deadline, show one day at a time behind a scrollable date strip with missed counts, and restyle the app calm and Apple-like.

**Architecture:** Pure day functions in `logic.js` (tested with node:test); `app.js` renders a shared selected day (`selDay`) on the main screen and in the project panel; `index.html` CSS rewritten. Same stores, same data, new optional task field `day`.

**Tech Stack:** vanilla JS modules, node:test, Playwright (global) e2e.

**Spec:** `docs/superpowers/specs/2026-12-10-command-center-days-design.md`

## Global Constraints
- Task fields: `day` (YYYY-MM-DD or absent) = when to work on it; `due` = deadline. Both optional.
- Day lists show leaf tasks only. Main screen: active projects only.
- Missed count only for dates before today. Red used only for that count.
- Plan my day plans `selDay`: at most 3 tasks put on that day, at most 2 suggestions.
- No streak counter. 360px wide with no sideways scroll. All data escaped.

## Review Focus
- A broken-down task whose steps have different days: each step appears on its own day; the parent never appears in a day list.
- Undone task with a past day and a later deadline: counts as missed on its day, and shows in From earlier today.
- Selecting a future day: no missed count, From earlier hidden, Plan plans that day.
- Old data with no `day` on any task: everything sits in Not scheduled, nothing breaks.
- Ticking the last task of today shows "Day done".

---

### Task 1: Day logic

**Files:** Modify `command-center/logic.js`; Test `command-center/test/logic.test.js`

**Interfaces — Produces:**
- `addDays(ymd: string, n: number) -> string`
- `stripDays(today, back, fwd) -> string[]` (back+fwd+1 dates, ascending)
- `leaves(tasks) -> task[]` (tasks that are no one's parent)
- `onDay(tasks, day) -> task[]` leaves with `t.day === day`
- `missedCount(tasks, day, today) -> number` undone leaves on `day` when `day < today`, else 0
- `dayDone(tasks, day, today) -> boolean` `day <= today`, ≥1 leaf on day, all done
- `carryOver(tasks, today) -> task[]` undone leaves with `day < today`
- `unscheduled(tasks) -> task[]` undone leaves with no `day`
- `weekDone(tasks, today) -> number` count of the 7 days ending today where `dayDone`

- [ ] Step 1: tests — `addDays('2026-12-31',1)==='2027-01-01'`; `stripDays('2026-12-10',1,1)` = 9,10,11; parent with 2 steps on different days: `onDay` returns one step per day, never the parent; `missedCount` 2 for past day with 2 undone, 0 for today and future; `dayDone` false for empty day and future day; `carryOver` excludes today's tasks and done ones; `unscheduled` excludes parents and done; `weekDone` counts 2 when two of last 7 days are fully done.
- [ ] Step 2: `node --test` → FAIL (not exported).
- [ ] Step 3: implement.
- [ ] Step 4: `node --test` → all pass.
- [ ] Step 5: commit.

### Task 2: Day view, panel, plan, restyle

**Files:** Modify `command-center/index.html`, `command-center/app.js`; Create `command-center/e2e/days.mjs`; Modify existing e2e only where selectors change.

**Interfaces — Consumes:** Task 1 functions.
- Main: `#strip` (buttons `.day[data-day]`, `.miss` badge with count, `.ok` check), `#day-title`, `#ring` + `#ring-label` ("N of M done"), `#day-list`, `#earlier` with `#move-all`, `#suggest` (plan.maybe), `#week` text, `#plan-btn` (plans `selDay`).
- Panel: `#p-strip` same structure filtered to the project, `#p-tasks` = that project's tasks on `selDay`, `#p-earlier`, `#p-unsched` (each with `[data-sched]` button putting it on `selDay`), `#nt-title` + `#nt-due` (deadline); new task gets `day: selDay`.
- Break down steps inherit parent `day`.
- `#day-done` shows "Day done ✓" when `dayDone` for selDay.

- [ ] Step 1: write `e2e/days.mjs` (localStorage mode, port 8768): seed via localStorage key `command-center-local-v1` a project with tasks yesterday(1 undone), today(2), none(1); assert strip badge for yesterday shows 1; today list has 2; From earlier has 1; Move to today → today list 3, badge gone; tick all 3 → `#day-done` visible; tap tomorrow → empty list, no From earlier; panel Not scheduled has 1, schedule it → appears in panel day list; 360px no overflow.
- [ ] Step 2: run → FAIL.
- [ ] Step 3: implement app.js + index.html.
- [ ] Step 4: run days/smoke/claude/db e2e + node --test → all pass (update old e2e selectors `#must` → `#day-list`; plan test asserts must tasks land on today).
- [ ] Step 5: commit, screenshots at 2x for phone and desktop.

### Task 3: Publish
- [ ] Publish `index.html`, `app.js`, `logic.js` to artifact `ca4c33c8-5db8-4df1-9001-f7aaa6eede9c` with publish_files; push branch.
