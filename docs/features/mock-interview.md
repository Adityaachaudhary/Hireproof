# Feature design: Mock interview with AI feedback

Status: **v1 built (2026-12-14). Needs migration 0005 applied** · Roadmap: Tier 1 #2 (`docs/ROADMAP.md`)

## Problem

Questions could only be *read*. Users never practised saying an answer, and
never found out what they missed.

## Groq call budget

| Action | Groq calls |
|---|---|
| Open the mock interview page, browse questions, view history | **0** |
| Answer by voice (browser speech recognition, not Whisper) | **0** |
| Word count, timer, filler words, pace | **0** (computed locally) |
| Submit an answer shorter than 25 words | **0** (rejected before any call) |
| Submit the exact same answer again (case/spacing ignored) | **0** (stored feedback returned) |
| **Submit an answer** | **1** |
| **Answer the follow-up question** (optional, max 1 per answer) | **1** |
| Daily cap per user | **40** feedback calls per rolling 24 h |

So one question practised with its follow-up costs **2 calls**; without the
follow-up, **1**. The one call returns everything at once: score, covered
points, STAR check, strengths, improvements, best line and the follow-up
question. `callGroqJSON` retries only on rate limits / server errors (up to
4 attempts), and those retries are the same logical call.

Each call sends roughly 600–2,500 input tokens (question, outline points,
linked requirements, answer capped at 8,000 characters) and gets ~300–500
tokens back.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Voice | Browser Web Speech API | 0 Groq calls; works in Chrome/Edge/Safari. Firefox: typing only |
| Grading basis | The question's `answer_outline`, split into numbered points in code | The model returns *indexes*, so it can't invent points |
| Model trust | Indexes range-checked, score clamped 0–10, score ≤ 3 if no point covered, best line must appear verbatim in the answer, STAR only for behavioural | Same "verify in code" rule as gap analysis |
| Follow-ups | One per answer; the follow-up's own feedback never asks another | Bounded cost, still realistic |
| Storage | `mock_attempts` table (answer, score, validated feedback) | History and progress per question |
| Hidden by default | Expected points behind "Peek" | Practising recall, not reading |

## Flow

1. Kit header → **Mock interview** (or "practise answering →" on any question).
2. Pick a question (sidebar shows best score per question).
3. Type or dictate; the timer starts with the first word.
4. **Get feedback** → score /10, verdict, expected points ●/○, STAR chips,
   what worked, what to improve, strongest line, words/time/fillers.
5. Optional: answer the interviewer's follow-up → nested feedback.
6. Attempts at the question are charted; click one to reopen it.

## Data

`supabase/migrations/0005_mock_interviews.sql`: `mock_attempts` (kit_id,
question_id, parent_attempt_id, prompt, answer, answer_hash, mode,
duration_sec, score, feedback jsonb, created_at), own-row RLS, indexes for
per-question history, the daily cap and the duplicate-answer cache.

## API

`POST /api/kits/[id]/mock` `{ question_id, answer, mode, duration_sec, parent_attempt_id }`.
Guards run cheapest first: length → duplicate cache → daily cap → the one
Groq call.

## Tests

`tests/mock.test.ts`: outline splitting (bullets, prose clauses, sentences),
local metrics, feedback validation (indexes, clamping, score cap, invented
quotes, STAR/follow-up rules), one call per answer, hashing, input schema.

## Later

- Groq Whisper as an opt-in for Firefox / better accuracy (+1 call per voice answer)
- Full mock round: 5 questions back to back, one summary
- Feed weak points into the daily review queue
