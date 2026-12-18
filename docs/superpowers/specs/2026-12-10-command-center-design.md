# Command Center: design

Date: 10 Dec 2026 · Owner: Ahmed

## Why

Ahmed runs an internship (Akij, 10k BDT/month, ~11 h weekdays incl. travel) plus three
business bets, and keeps losing track: progress is invisible, ideas are scattered across
many chats and trackers, so he hops between projects instead of finishing them. The goal
for Sept 2027 is steady monthly income (family floor 35–40k BDT) and 5–10 lakh savings
for a possible Master's in early 2028.

## Strategy it supports (Option 1, chosen)

- Dec–Jan: Academy demo + January weekend pilot; Uthon starter products + Musalla Shelf
  pre-orders; MarginBird automation built in evenings, no outreach yet.
- Feb–Mar: Uthon Ramadan sprint (Ramadan ~8 Feb, Eid ~10 Mar); Academy club runs;
  automation tested on 20 leads.
- Apr on: keep the stronger local business; MarginBird becomes the main bet, using Uthon
  and the Academy as its first case studies.

Income ladder (new income on top of Akij's 10k):

| By | New income | Total |
|---|---|---|
| Mar 2027 | +15k | ~25k |
| Jun 2027 | +40k | ~50k (family floor covered by own work) |
| Sep 2027 | +80–100k | ~1 lakh (40–60k saved per month) |

## Goals

- One home for all work: three project lanes (Uthon, Academy, MarginBird) plus a Floor lane
  (Akij, job applications, IELTS, Master's tracking).
- Each project has milestones from start to finish with a visible progress bar.
- Hard cap of 3 active projects; new ideas go to an Idea Parking Lot and can only be promoted
  when a slot is finished or dropped on purpose.
- Income log and ladder meter against the targets above.
- "Plan my day": Claude inside the app picks at most 3 must-dos, 2 if-time, and hides the rest.
- Claude in any chat can read and update the same data (artifact database), and says what it changed.
- Friday morning review session: progress, income, next week's top 3.
- Works in the browser on phone and computer; installable as a desktop app.

## Non-goals

- No team features, no client CRM (MarginBird lead pipeline stays in its own system).
- No automatic changes without Ahmed seeing them.
- Calendar sync is optional and not in the first version (Ahmed hasn't confirmed his calendar).

## Anti-goals

- Becoming one more tracker that sits beside the old ones. It replaces the weekend checklist,
  weekend plan sheet and MarginBird 30-day tracker as the place to look.
- Spending more time organising than doing: adding a task or idea must take one tap and a line.

## Approaches considered

- A. Custom artifact app with a database and Claude built in (chosen): only option that shows
  progress visually and lets every chat update it.
- B. Doc or Sheet tracker: fastest, but one more checklist, weak at showing progress.
- C. Notion or Trello: powerful, but another app to set up and maintain.

## Built so far vs left to the builder

Decided: the lanes, cap of 3, parking lot, ladder targets, Plan my day rules, Friday review.
Builder's calls: layout, colours, data shape, seed milestones taken from the existing plans
(Uthon plan, Academy summary, MarginBird agent OS, weekend checklist).
