/**
 * Calendar helpers for the daily loop. "Days" are YYYY-MM-DD strings in
 * the user's local time zone, computed in the browser; the server only
 * stores and compares them.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isDayString(s: unknown): s is string {
  return typeof s === "string" && DATE_RE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}

/** The local calendar day of a moment, e.g. "2026-12-14". */
export function localDay(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Whole days from `from` to `to` (both YYYY-MM-DD). Negative if `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/**
 * Consecutive practice days ending today — or ending yesterday, since a
 * streak isn't broken until today is over.
 */
export function computeStreak(days: Iterable<string>, today: string): { current: number; practisedToday: boolean } {
  const set = new Set(days);
  const practisedToday = set.has(today);
  let cursor = practisedToday ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, practisedToday };
}

export type InterviewCountdown =
  | { status: "none" }
  | { status: "past"; daysAgo: number }
  | { status: "today" }
  | { status: "before-plan"; daysLeft: number; startsIn: number }
  | { status: "active"; daysLeft: number; day: number; totalDays: number };

/**
 * Where the user is in their study plan. The plan ends the day before the
 * interview: with a 5-day plan and the interview on a Saturday, Day 1 is
 * Monday and Day 5 is Friday. Earlier days are "before-plan".
 */
export function interviewCountdown(
  interviewDate: string | null | undefined,
  totalDays: number,
  today: string
): InterviewCountdown {
  if (!isDayString(interviewDate)) return { status: "none" };
  const daysLeft = daysBetween(today, interviewDate);
  if (daysLeft < 0) return { status: "past", daysAgo: -daysLeft };
  if (daysLeft === 0) return { status: "today" };
  const day = totalDays - daysLeft + 1;
  if (day < 1) return { status: "before-plan", daysLeft, startsIn: 1 - day };
  return { status: "active", daysLeft, day: Math.min(day, totalDays), totalDays };
}
