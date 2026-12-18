# Command Center: days, deadlines and a calmer look — short design

Approved by Ahmed in chat, 10 Dec 2026. Builds on `2026-12-10-command-center-design.md`.

## Why
Ahmed wants to open the app and see *only what today asks of him*, feel pulled to finish it, and look back or ahead by date. Priority: the psychology of finishing. Look: minimal, a little Apple-like, cozy.

## Goals
- Every task can have a **day** (when he works on it) and a **deadline** (`due`, when it must be finished).
- A **date strip** (scrolls sideways through past and future days) on the main screen and in each project panel. Tap a date to see that day's tasks.
- Past dates with unfinished tasks show a **red number** (count missed). Fully-finished days show a soft check.
- Today also lists **From earlier** (missed tasks from past days) with one tap **Move to today**.
- Tasks with no day sit in **Not scheduled**, each with a button to put it on the selected day.
- **Plan my day** plans the *selected* day (so he can plan tomorrow): Claude puts up to 3 tasks on that day and suggests up to 2 "if there's time".
- Finishing feels good: a progress ring for the day, a gentle tick animation, "Day done ✓", and "N days done this week".
- Look: off-white background, rounded white cards with soft shadows, system font (SF on Apple), one calm colour per project, lots of space, few borders. The green band becomes a quiet income card.

## Non-goals / anti-goals
- No streak counter (breaking it punishes). No red everywhere: red only for the missed count.
- No calendar-app sync yet.
- Not a rewrite: same data, same Claude features, same store.

## Approaches
1. **Day field on each task, planned by Ahmed/Claude** — picked. He decides what goes on a day; Claude helps.
2. Claude auto-spreads every task across days — rejected: the days would be Claude's guess, not his.

## Decided
- Day views list **leaf tasks only** (steps, not the big task they came from); a step shows its parent's title small. Steps from Break down inherit the parent's day.
- A new task added in a panel goes on the selected day.
- Main-screen day view shows tasks of **active** projects only.
- Overall project % stays as today (all leaf tasks).

## Left to the builder
- Strip range (about 3 weeks back and forward), exact colours, animation details, how the plan for a date is stored.

## Addendum (10 Dec, approved): grouped steps, short steps, tidy rows
- A broken-down task stays **one item** on its day; its steps live inside it, indented and smaller, foldable (folded shows the next step). A small ring shows its step progress.
- Day logic counts **items** (top-level tasks): a group is missed as 1, carried over as 1. The day ring adds partial credit for steps done (done steps / steps per group). Overall project % still counts leaf steps.
- Steps no longer get their own day; they follow their big task.
- Break down asks for steps of about 8 words max, returned as `{title, minutes}`; minutes show as a small "60m" tag.
- Main day list is grouped under small coloured project headings.
- Rows: title + one quiet meta line; Break down, Move to tomorrow and Delete sit behind one ⋯ button. "+ Today" stays visible in Not scheduled and suggestions.
- Existing long step titles are shortened in Ahmed's data; the original text is kept in a `note` field.
