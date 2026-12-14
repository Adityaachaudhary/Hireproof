/**
 * Spaced repetition (SM-2, tuned for interview prep). Pure: no I/O.
 *
 * Ratings are the existing 1–5 confidence buttons:
 *   1 No idea · 2 Shaky  → lapse: card comes back in 10 minutes
 *   3 Okay · 4 Confident · 5 Nailed it → interval grows: 1 day, 3 days, then × ease
 *
 * Interview prep runs on days, not months, so the second step is 3 days
 * (classic SM-2 uses 6), and when an interview date is set no card is
 * scheduled past the interview — it comes back in time for one last look.
 */

export type Rating = 1 | 2 | 3 | 4 | 5;

export interface SrsState {
  ease: number;
  interval_days: number;
  reps: number;
  lapses: number;
  last_rating: Rating | null;
  last_reviewed_at: string | null;
  due_at: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEARN_MS = 10 * 60 * 1000;
const MIN_EASE = 1.3;
const MAX_EASE = 5;
const DEFAULT_EASE = 2.5;
const MAX_INTERVAL_DAYS = 365;

export function initialState(now: Date): SrsState {
  return {
    ease: DEFAULT_EASE,
    interval_days: 0,
    reps: 0,
    lapses: 0,
    last_rating: null,
    last_reviewed_at: null,
    due_at: now.toISOString(),
  };
}

/** Start of the interview day (UTC) as a timestamp, or null when unset/invalid. */
function interviewStart(interviewDate: string | null | undefined): number | null {
  if (!interviewDate || !/^\d{4}-\d{2}-\d{2}$/.test(interviewDate)) return null;
  const t = Date.parse(`${interviewDate}T00:00:00Z`);
  return Number.isNaN(t) ? null : t;
}

export function review(
  prev: SrsState | null,
  rating: Rating,
  now: Date,
  interviewDate?: string | null
): SrsState {
  const state = prev ?? initialState(now);
  const q = rating;
  const ease = Math.min(MAX_EASE, Math.max(MIN_EASE, state.ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))));
  const nowMs = now.getTime();

  if (q < 3) {
    return {
      ease,
      interval_days: 0,
      reps: 0,
      lapses: state.lapses + 1,
      last_rating: rating,
      last_reviewed_at: now.toISOString(),
      due_at: new Date(nowMs + RELEARN_MS).toISOString(),
    };
  }

  const reps = state.reps + 1;
  let interval = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(Math.max(1, state.interval_days) * ease);
  interval = Math.min(MAX_INTERVAL_DAYS, Math.max(1, interval));

  let due = nowMs + interval * DAY_MS;
  const cap = interviewStart(interviewDate);
  // Never schedule past the interview; but keep at least half a day so a
  // card isn't due again within the same sitting.
  if (cap !== null && cap > nowMs && due > cap) {
    due = Math.max(cap, nowMs + DAY_MS / 2);
    interval = Math.max(0, Math.round((due - nowMs) / DAY_MS));
  }

  return {
    ease,
    interval_days: interval,
    reps,
    lapses: state.lapses,
    last_rating: rating,
    last_reviewed_at: now.toISOString(),
    due_at: new Date(due).toISOString(),
  };
}

/**
 * Cards practised before spaced repetition existed have a confidence and a
 * last_reviewed_at in kit_data but no review row. Treat them as if they
 * had been scheduled then, so they don't all flood in as "new".
 */
export function stateFromLegacy(confidence: Rating, lastReviewedAt: string | null, now: Date): SrsState {
  const reviewed = lastReviewedAt && !Number.isNaN(Date.parse(lastReviewedAt)) ? new Date(lastReviewedAt) : now;
  if (confidence < 3) {
    return { ...initialState(reviewed), lapses: 1, last_rating: confidence, last_reviewed_at: reviewed.toISOString() };
  }
  const interval = confidence >= 4 ? 3 : 1;
  return {
    ease: DEFAULT_EASE,
    interval_days: interval,
    reps: confidence >= 4 ? 2 : 1,
    lapses: 0,
    last_rating: confidence,
    last_reviewed_at: reviewed.toISOString(),
    due_at: new Date(reviewed.getTime() + interval * DAY_MS).toISOString(),
  };
}
