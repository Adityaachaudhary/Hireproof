# Feature design: Daily practice loop

Status: **v1 built (2026-12-14). Needs migration 0004 applied** · Roadmap: Tier 1 #4 (`docs/ROADMAP.md`)

## Problem

Users generate a kit, practise once, and never come back. Practice mode
showed every card in least-confident order, with no notion of "what should
I look at today", no interview date, and no reason to return tomorrow.

## Constraint: keep API calls down

- **No LLM calls.** Spaced repetition, the countdown and the streak are
  plain date maths (`lib/practice/*`).
- **Batched saves.** Ratings are buffered in the browser and sent to
  `POST /api/reviews` every 10 cards, at the end of a round, and on page
  hide (keepalive). Before: 1 request per card, each rewriting the whole
  kit JSON. Now: a 30-card round costs ~3 requests.
- **Server-built pages.** `/today` loads everything in 3 parallel queries
  and the browser computes the queue: no client fetches until ratings are
  saved. The dashboard's Today card adds 2 small queries to the page load.
- **No email reminder in v1.** It needs an email provider and a scheduled
  job (more external calls). Left for later.

## Decisions

| Decision | Choice | Why |
|---|---|---|
| Algorithm | SM-2, ratings 1–5 = existing confidence buttons | Well known, small, no new UI |
| Intervals | 1 day, 3 days, then × ease; ratings 1–2 → back in 10 min | Interview prep runs on days, not months |
| Interview date | Optional per kit (`kits.interview_date`); no card scheduled past it | Last look before the interview |
| Where state lives | `card_reviews` table, keyed by (kit_id, card_id) | "What's due" is one indexed query across kits |
| kit_data | `confidence` / `last_reviewed_at` still updated | Existing kit stats keep working |
| Legacy ratings | Cards rated before this feature get an inferred schedule | They don't all reappear as "new" |
| Who computes the schedule | Server (`applyReviews`), from ratings only | Clients can't push cards out or fake streaks |
| Day boundaries | The browser's local date, sent with each batch (±1 day of UTC allowed) | Streaks follow the user's midnight |
| New cards | 10 per round, soonest-interview kit first; "10 more" on demand | Avoids a wall of 100 cards on day one |

## Flow

1. `/today` (sidebar) → due cards across all kits (oldest first, max 50) +
   10 new cards → flip-card review (`ReviewSession`).
2. Cards rated 1–2 come back once at the end of the round.
3. Kit practice mode uses the same component: due → new → not-yet-due.
4. Kit header: interview date picker + "Day 3 of 7 · 4 days to go". The
   Schedule tab marks today's plan day.
5. Dashboard: "N cards due · streak" card.

## Data

`supabase/migrations/0004_daily_practice_loop.sql`:
- `kits.interview_date date`
- `card_reviews` (kit_id, card_id, user_id, ease, interval_days, reps,
  lapses, last_rating, last_reviewed_at, due_at), own-row RLS, index on
  (user_id, due_at)
- `practice_days` (user_id, day, reviews), own-row RLS

Before the migration is applied, practice still works: loaders return
empty results, so every card counts as new, but saving ratings fails with a
"apply migration 0004" message.

## API

| Route | Does |
|---|---|
| `POST /api/reviews` | Save up to 50 ratings: SM-2 server-side, kit confidence, practice day |
| `PATCH /api/kits/[id]/interview-date` | Set or clear the interview date |

`POST /api/kits/[id]/practice` (one rating per call) is no longer used by
the UI; kept for compatibility.

## Tests

`tests/practice.test.ts`: SM-2 intervals, lapses, ease bounds, interview
cap, legacy inference; day maths, streaks, countdown; Today and kit queue
ordering and caps; batch application, validation and clock bounds.

## Later

- Email or push reminder (needs a provider + scheduled job)
- `.ics` export of the plan with the interview date
- Per-question practice (not just flashcards) in the daily queue
- Heatmap of practice days
