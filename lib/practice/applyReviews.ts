import { z } from "zod";
import type { Kit } from "@/types/kit";
import { review, type Rating, type SrsState } from "@/lib/practice/srs";
import { isDayString } from "@/lib/practice/dates";
import { cardState, reviewKey } from "@/lib/practice/queue";

/**
 * Server side of a batched review save. The browser only sends ratings;
 * the schedule is always computed here, so a client can't push a card
 * a year out or fake a streak.
 */

export const MAX_REVIEWS_PER_BATCH = 50;
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const MAX_AGE_MS = 2 * 24 * 60 * 60 * 1000;

export const ReviewBatchSchema = z.object({
  day: z.string().refine(isDayString, "day must be YYYY-MM-DD"),
  reviews: z
    .array(
      z.object({
        kit_id: z.string().uuid(),
        card_id: z.string().min(1).max(64),
        rating: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
        reviewed_at: z.string().optional(),
      })
    )
    .min(1)
    .max(MAX_REVIEWS_PER_BATCH),
});
export type ReviewBatch = z.infer<typeof ReviewBatchSchema>;

/** The client's local day may differ from UTC by up to a day either way. */
export function isPlausibleDay(day: string, now: Date): boolean {
  const diff = Math.abs(Date.parse(`${day}T00:00:00Z`) - Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`));
  return diff <= 24 * 60 * 60 * 1000;
}

/** Uses the client's timestamp when plausible (so offline-buffered ratings keep their time), else now. */
export function reviewTime(reviewedAt: string | undefined, now: Date): Date {
  const t = reviewedAt ? Date.parse(reviewedAt) : NaN;
  if (Number.isNaN(t) || t > now.getTime() + MAX_CLOCK_SKEW_MS || t < now.getTime() - MAX_AGE_MS) return now;
  return new Date(t);
}

export interface KitForReview {
  id: string;
  interview_date: string | null;
  kit: Kit;
}

export interface ReviewUpsert extends SrsState {
  kit_id: string;
  card_id: string;
}

export interface AppliedReviews {
  upserts: ReviewUpsert[];
  /** Kits whose flashcard confidence changed, with the updated kit. */
  kits: Map<string, Kit>;
  /** Reviews that were applied (unknown kits/cards are skipped). */
  applied: number;
}

export function applyReviews(
  batch: ReviewBatch["reviews"],
  kits: Map<string, KitForReview>,
  existing: Map<string, SrsState>,
  now: Date
): AppliedReviews {
  const states = new Map(existing);
  const touched = new Map<string, ReviewUpsert>();
  const confidence = new Map<string, Map<string, { rating: Rating; at: string }>>();
  let applied = 0;

  for (const r of batch) {
    const kit = kits.get(r.kit_id);
    const card = kit?.kit.flashcards.find((f) => f.id === r.card_id);
    if (!kit || !card) continue;

    const key = reviewKey(r.kit_id, r.card_id);
    const at = reviewTime(r.reviewed_at, now);
    const prev = states.get(key) ?? cardState(r.kit_id, card, new Map(), at);
    const next = review(prev, r.rating, at, kit.interview_date);
    states.set(key, next);
    touched.set(key, { kit_id: r.kit_id, card_id: r.card_id, ...next });

    if (!confidence.has(r.kit_id)) confidence.set(r.kit_id, new Map());
    confidence.get(r.kit_id)!.set(r.card_id, { rating: r.rating, at: next.last_reviewed_at ?? at.toISOString() });
    applied++;
  }

  // Keep kit_data's confidence in step, so kit stats ("practiced") stay right.
  const updatedKits = new Map<string, Kit>();
  for (const [kitId, cards] of confidence) {
    const kit = kits.get(kitId)!.kit;
    updatedKits.set(kitId, {
      ...kit,
      flashcards: kit.flashcards.map((f) => {
        const c = cards.get(f.id);
        return c ? { ...f, confidence: c.rating, last_reviewed_at: c.at } : f;
      }),
    });
  }

  return { upserts: [...touched.values()], kits: updatedKits, applied };
}
