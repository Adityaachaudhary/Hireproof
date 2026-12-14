# Application tracker

Status: v1 built · Migration: `supabase/migrations/0007_application_tracker.sql`

## What it does

The dashboard becomes **Your applications**: a board with one column per
stage, so the user sees every job they're going for and where each one stands.

- **Board view** (default, `/dashboard`) and **List view** (`/dashboard?view=list`, the old kit grid plus a stage badge).
- Columns: Saved → Applied → Screening → Interviewing → Offer, plus **Closed** (Rejected / Withdrawn).
- Move a card by **dragging** it (desktop) or with the **stage menu** on the card (keyboard, touch).
- Each card shows role, company, readiness %, an interview countdown (from the kit's interview date), the applied date and days in the current stage.
- **Notes** on a card: applied date, free-text notes (≤2000 chars), and a timeline of stage changes.
- **Pipeline strip**: active, applied, interviewing, offers, response rate.
- The kit page header has the same stage picker ("Application"), next to the interview date.

## AI calls

**None.** Every change is one small `PATCH /api/kits/[id]/application`.

## Data model

One kit = one application, so the fields are columns on `kits` (covered by
the existing kits RLS policies):

| Column | Type | Notes |
|---|---|---|
| `app_stage` | text, default `saved` | one of the 7 stages (check constraint) |
| `app_stage_changed_at` | timestamptz | set on every stage change |
| `app_applied_on` | date | filled automatically with the user's local day the first time a card leaves *Saved*; editable |
| `app_notes` | text, default `''` | ≤2000 chars |
| `app_history` | jsonb array | `[{ stage, at }]`, last 30 changes |

Existing kits become *Saved* applications when the migration runs.

## Rules (lib/application/tracker.ts, unit-tested)

- Same stage again → no write, no history entry.
- `applied_on` is auto-filled only if empty, only when leaving *Saved*, and only when the browser sent its local day; an explicit value wins.
- **Response rate** = sent applications that got any reply ÷ sent applications.
  *Sent* = ever reached a stage past *Saved* (withdrawing a never-sent one doesn't count).
  *Reply* = reached Screening / Interviewing / Offer, or was Rejected.

## Degrades without the migration

`lib/application/load.ts` falls back to the old column list, so the
dashboard still loads; the board then shows "apply migration 0007", and the
API returns `NOT_CONFIGURED`.

## Files

- `types/application.ts`: stages, labels, glyphs, Zod patch schema, `applicationFromRow`
- `lib/application/tracker.ts`: `buildApplicationUpdate`, `summarizePipeline`, `daysSince`
- `lib/application/load.ts`, `lib/application/client.ts`
- `app/api/kits/[id]/application/route.ts`
- `components/dashboard/TrackerBoard.tsx`, `components/application/StageSelect.tsx`, `components/application/ApplicationControl.tsx`
- `tests/application.test.ts`
