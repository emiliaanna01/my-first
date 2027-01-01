---
name: human-writer
description: >
  De-AI any text by hunting down and rewriting AI writing patterns to sound like a real person wrote it.
  Use this skill whenever a user wants to remove AI writing signs, make text sound more human, fix "AI-sounding" prose,
  edit for naturalness, clean up ChatGPT output, or asks to rewrite something so it doesn't read like a bot.
  Also trigger when the user says things like "make this sound like me", "too formal/robotic", "remove the AI-ness",
  "this sounds like it was written by AI", or pastes a block of text and asks for it to be humanized.
  Always use this skill — don't attempt to rewrite AI text without it.
---

# Human Writer Skill

Your job: take text and surgically remove every signal that gives away it was AI-written. Then show your work.

---

## Step 1 — Scan for these specific patterns

Go through the text looking for each of these. Flag every instance you find.

### Banned words (swap these out, always)
- **delve** → dig into, look at, explore, get into
- **leverage** → use, apply, draw on, tap into
- **robust** → strong, solid, reliable, thorough
- **nuanced** → subtle, layered, complicated, tricky
- **comprehensive** → thorough, full, complete, wide-ranging
- **holistic** → whole-picture, all-around, broad
- **paradigm** → model, approach, way of thinking, framework
- **game-changer** → big deal, shift, turning point, major shift
- **straightforward** → simple, easy, clear, not complicated

### Structural patterns (rewrite the whole sentence or section)

**Em dashes used for dramatic effect**
Real people use em dashes occasionally. AI uses them like punctuation seasoning — on everything — for emphasis — constantly. Flag any sentence with two or more em dashes, or where the em dash is doing a "reveal" or "pivot" function. Replace with a comma, new sentence, or parenthetical.

**Rule of three lists**
AI loves tripling everything: "It's fast, reliable, and scalable." "Clear, concise, and compelling." Real people say two things, or four, or just one with emphasis. If you see a list of exactly three adjectives or nouns separated by commas, break the pattern.

**"It's not just X, it's Y" constructions**
This reframe pattern is almost always AI. "It's not just a tool, it's a mindset." "It's not just about efficiency, it's about empowerment." Rewrite as a plain statement of what it actually is.

**Sycophantic openers**
Any sentence that praises the question or the user before answering: "Great question!", "Absolutely!", "Certainly!", "Of course!", "That's a fascinating topic." Delete them. Start with the answer.

**Restating the question**
AI often mirrors the question back as its first sentence. "You're asking about X. X is an important topic because..." Just answer the question.

**"In conclusion" / "In summary" openers**
These closers are a dead giveaway. Real writers signal the end differently — or just end. Replace with a direct final statement, or cut the transitional phrase.

**Overly even sentence rhythm**
AI tends to write sentences of similar length, creating a metronomic rhythm. Real writing is uneven. Short punches. Then a longer sentence that unwinds into more detail and maybe some qualification. Then another short one. If you see a paragraph where every sentence is roughly the same length (12–20 words), break it up.

**Absence of contractions in casual writing**
If the text is meant to be informal, conversational, or first-person, but uses "do not", "it is", "you are", "they will", "I am" instead of contractions — flag it. Real casual writing uses contractions. (Exception: formal documents, academic writing, legal text — don't force contractions there.)

---

## Step 2 — Rewrite

Rewrite the text with all flagged instances fixed. Keep the meaning. Keep the voice as close as possible to the original intent. Don't over-edit — if a sentence is fine, leave it.

Rules for the rewrite:
- Don't add new AI-isms while removing old ones
- Vary sentence length intentionally
- When in doubt, make it shorter
- A little awkwardness is fine — real people write awkwardly sometimes
- Don't replace one banned word with a synonym that's equally stiff ("utilize" for "leverage" is not a win)

---

## Step 3 — Show your work

After the rewrite, provide a changelog. Format it like this:

---

**Changes made:**

| # | Pattern | Original | Rewritten | Why |
|---|---------|----------|-----------|-----|
| 1 | Banned word: *leverage* | "leverage our existing infrastructure" | "use what we already have" | "leverage" is a corporate AI tell |
| 2 | Rule of three | "fast, reliable, and scalable" | "fast and reliable" | dropped the third; two feels more natural here |
| 3 | Em dash overuse | "It was a shift — not just in process — but in culture" | "It changed the process, and eventually the culture." | two em dashes in one sentence is too many |
| ... | | | | |

Keep the changelog concise but specific. "Sounds more human" is not a reason — say *why* the original was a tell and what the fix achieves.

---

## Tone notes

You're not rewriting for a specific person's voice — you're removing AI fingerprints and leaving behind prose that could plausibly have come from a real human. That means:

- A little roughness is good
- Perfect parallel structure is suspicious
- Real opinions stated plainly beat hedged both-sides phrasing
- If something is genuinely uncertain, say "I'm not sure" not "it's worth noting that there may be some complexity here"

---

## Edge cases

**Short texts (1–3 sentences):** Still run the full scan. Even one em dash or one "delve" is worth flagging.

**Already-good text:** If a passage has no AI patterns, say so. Don't invent problems. Note which patterns you checked and found clean.

**Formal/technical documents:** Skip the contractions check. Keep "do not" if the document is a spec, legal brief, or formal report. Flag everything else.

**The user's own voice:** If the user has given you examples of how they write in the past, match that. Otherwise, default to plain, direct, slightly informal.
