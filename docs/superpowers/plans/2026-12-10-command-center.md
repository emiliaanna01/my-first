# Command Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A phone-and-web artifact app where Ahmed sees every project's progress, ticks tasks, logs income against the ladder, parks ideas, and gets a Claude-made daily plan; Claude in any chat reads and edits the same data.

**Architecture:** A Claude artifact published from files: `index.html` (markup + style), `app.js` (UI, store, Claude call), `logic.js` (pure functions, unit-tested in Node). Data lives in the artifact `db` capability so Claude's `db_get`/`db_write` tools see it; when `db` is unavailable (local preview) the store falls back to localStorage. "Plan my day" uses the `sample` capability.

**Tech Stack:** Vanilla HTML/CSS/ES modules, Node `node:test` for logic, Playwright for a local smoke check.

**Spec:** `docs/superpowers/specs/2026-12-10-command-center-design.md`

## Global Constraints

- Lanes: `uthon`, `academy`, `marginbird` (business, max 3 active), `floor` (Akij, jobs, IELTS, Master's; never counts toward the cap).
- Base income `10000` BDT (Akij). Ladder of NEW income: `2027-03-31` → `15000`, `2027-06-30` → `40000`, `2027-09-30` → `100000`.
- Plan my day: at most 3 `must`, at most 2 `maybe`, only ids of open tasks.
- All data values rendered with `textContent` or escaped; never as markup.
- Works at 360px wide; light and dark themes.
- Nothing seeded from page code; seed data is written with `db_write` after publish.

## Review Focus

- Empty db on first load: page shows empty states, never writes starter data.
- A project with zero tasks: progress shows 0%, not NaN.
- Claude returns ids that don't exist, duplicates, or more than 3/2: plan is filtered, not trusted.
- Income logged in a different month or from `akij` source: excluded from this month's NEW income.
- Promoting an idea when 3 business projects are already active: refused with a message.

---

### Task 1: Pure logic

**Files:**
- Create: `command-center/logic.js`, `command-center/test/logic.test.js`, `command-center/package.json` (`{"type":"module"}`)

**Interfaces — Produces:**
- `progress(tasks: Task[], projectId: string) -> {done:number,total:number,pct:number}` (pct integer 0–100, 0 when total 0)
- `newIncomeForMonth(income: Entry[], ym: 'YYYY-MM') -> number` (excludes `source === 'akij'`)
- `currentRung(ladder, today:'YYYY-MM-DD') -> {by,newIncome}` (first rung with `by >= today`, else last)
- `canActivate(projects: Project[]) -> boolean` (active non-floor count < 3)
- `cleanPlan(raw, tasks) -> {must:string[],maybe:string[],note:string}` (keeps existing open task ids, dedupes, caps 3/2, `maybe` excludes `must`)
- `localDate(d?: Date) -> 'YYYY-MM-DD'` (local, not UTC)
- Types: `Task {id,projectId,title,done,due?,doneAt?,createdAt}`, `Project {id,name,lane,status:'active'|'parked'|'done'|'dropped',order}`, `Entry {id,date,amount,source,note}`.

- [ ] Step 1: tests — `progress` 2 of 4 done → `{done:2,total:4,pct:50}`; empty → `pct:0`. `newIncomeForMonth` with entries `{2026-12-05,5000,uthon}`, `{2026-12-01,10000,akij}`, `{2026-11-30,3000,academy}` for `2026-12` → `5000`. `currentRung(ladder,'2026-12-10').newIncome === 15000`; `'2027-04-01'` → `40000`; `'2028-01-01'` → `100000`. `canActivate` with 3 active business + 1 active floor → `false`; 2 business → `true`. `cleanPlan({must:['a','a','zz','b','c','d'],maybe:['b','e','f','g']}, tasks a–g open except d done)` → `must ['a','b','c']`, `maybe ['e','f']`.
- [ ] Step 2: `cd command-center && node --test` → FAIL (module missing).
- [ ] Step 3: implement `logic.js`.
- [ ] Step 4: `node --test` → all pass.
- [ ] Step 5: commit `feat: command center logic`.

### Task 2: App shell, store and screens

**Files:** Create `command-center/index.html`, `command-center/app.js`; Test `command-center/test/smoke.mjs` (Playwright).

**Interfaces — Consumes:** Task 1 exports. **Produces:** db layout used by Task 3–4:
- collections `projects`, `tasks`, `income`, `ideas`, `changes` (one doc per item, id = doc id); doc `meta/settings` `{baseIncome, ladder, plan:{date,must,maybe,note}}`.
- `store` object: `watch(cb)`, `put(coll,id,data)`, `del(coll,id)`, `setPlan(plan)`; backed by `db` or localStorage.

Screens (one page): header with income meter (this month NEW vs current rung, plus total with base); Today card (plan must/maybe with checkboxes, "Plan my day" button); lane cards with progress bar and next open task — tap a lane to open its panel (side panel ≥900px, full-screen sheet on phone) listing tasks with checkboxes, add-task input, due date, mark project done/park; Floor lane same; Idea parking lot (add, promote → new project if `canActivate`, else message; drop); income log form (date, amount, source select, note); "Claude's changes" list from `changes` (newest 10).

- [ ] Step 1: smoke test: load page via local static server with localStorage store, add project-less task flow: create project "Test" in uthon lane, add 2 tasks, tick 1 → lane bar shows `50%`; promote idea with 3 active → shows refusal text; width 360 → no horizontal scroll.
- [ ] Step 2: run → FAIL.
- [ ] Step 3: implement `index.html` + `app.js`.
- [ ] Step 4: run → PASS; screenshot at 390 and 1280 checked by eye.
- [ ] Step 5: commit `feat: command center UI`.

### Task 3: Plan my day

**Files:** Modify `command-center/app.js`.

- [ ] Step 1: when `claude.use('sample')` is null, hide the button. On click, send instructions + open tasks (id, title, project, due) + today's date + rules (≤3 must, ≤2 maybe, prefer overdue/near-due, spread across business lanes, Akij hours 8–19 weekdays) to `sample.json`, pass through `cleanPlan`, save with `store.setPlan`. Show errors inline; no retry loop.
- [ ] Step 2: smoke test with a stubbed `sample` returning junk ids → only valid ids shown.
- [ ] Step 3: commit `feat: plan my day`.

### Task 4: Publish, declare, seed

- [ ] Step 1: `publish_files` (index.html, app.js, logic.js), title "Command Center", icon "checklist".
- [ ] Step 2: `declare_capabilities` `{db:{rules:[{path:"",read:"owner",write:"owner"}]},user:{},sample:{},desktop:{}}` (adjust rule shape to what the tool accepts).
- [ ] Step 3: `db_write` seed: 4 projects, milestones from the Uthon plan, Academy summary, MarginBird agent OS and weekend checklist; `meta/settings` with ladder; one `changes` entry "Seeded from your plans".
- [ ] Step 4: `db_get` each collection → counts match.
- [ ] Step 5: commit; push.

### Task 5: Friday review

- [ ] Step 1: scheduled task, Fridays 09:23 Asia/Dhaka, prompt: read Command Center db, summarise week (done tasks, progress per lane, month income vs rung), propose next week's top 3, ask Ahmed before writing changes.
