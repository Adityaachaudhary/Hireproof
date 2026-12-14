import type { Flashcard } from "@/types/kit";
import { stateFromLegacy, type SrsState } from "@/lib/practice/srs";

/**
 * Builds practice queues from flashcards plus their spaced-repetition
 * state. Pure: the same function runs on the server (dashboard counts)
 * and in the browser (the actual queue, against the user's clock).
 */

export interface QueueKit {
  id: string;
  title: string;
  interview_date: string | null;
  flashcards: Flashcard[];
}

/** card_reviews row as the client receives it. */
export interface ReviewRow extends SrsState {
  kit_id: string;
  card_id: string;
}

export type QueueKind = "due" | "new" | "ahead";

export interface QueueItem {
  key: string;
  kitId: string;
  kitTitle: string;
  card: Flashcard;
  kind: QueueKind;
  dueAt: string | null;
}

export const NEW_CARDS_PER_SESSION = 10;
export const MAX_DUE_PER_SESSION = 50;

export function reviewKey(kitId: string, cardId: string): string {
  return `${kitId}:${cardId}`;
}

export function indexReviews(rows: ReviewRow[]): Map<string, SrsState> {
  return new Map(rows.map((r) => [reviewKey(r.kit_id, r.card_id), r]));
}

/** A card's state: its review row, else one inferred from legacy confidence, else null (new). */
export function cardState(kitId: string, card: Flashcard, reviews: Map<string, SrsState>, now: Date): SrsState | null {
  const row = reviews.get(reviewKey(kitId, card.id));
  if (row) return row;
  if (card.confidence !== null) return stateFromLegacy(card.confidence, card.last_reviewed_at, now);
  return null;
}

function classify(kit: QueueKit, reviews: Map<string, SrsState>, now: Date): QueueItem[] {
  return kit.flashcards.map((card) => {
    const state = cardState(kit.id, card, reviews, now);
    const kind: QueueKind = state === null ? "new" : Date.parse(state.due_at) <= now.getTime() ? "due" : "ahead";
    return { key: reviewKey(kit.id, card.id), kitId: kit.id, kitTitle: kit.title, card, kind, dueAt: state?.due_at ?? null };
  });
}

function byDue(a: QueueItem, b: QueueItem): number {
  return Date.parse(a.dueAt ?? "") - Date.parse(b.dueAt ?? "");
}

/** Kits whose interview is soonest come first; no date sorts last. */
function kitPriority(kits: QueueKit[], today: string): Map<string, number> {
  const ranked = [...kits].sort((a, b) => {
    const ad = a.interview_date && a.interview_date >= today ? a.interview_date : "9999-12-31";
    const bd = b.interview_date && b.interview_date >= today ? b.interview_date : "9999-12-31";
    return ad.localeCompare(bd);
  });
  return new Map(ranked.map((k, i) => [k.id, i]));
}

/**
 * Today's review across every kit: all due cards (oldest due first,
 * capped), then a handful of new cards from the kits whose interviews
 * are soonest. `newItems` holds every new card in that order, so the
 * UI can offer further batches without rebuilding the queue.
 */
export function buildTodayQueue(
  kits: QueueKit[],
  reviews: Map<string, SrsState>,
  now: Date,
  today: string,
  newLimit: number = NEW_CARDS_PER_SESSION
): { items: QueueItem[]; newItems: QueueItem[]; dueTotal: number; newTotal: number } {
  const all = kits.flatMap((k) => classify(k, reviews, now));
  const due = all.filter((i) => i.kind === "due").sort(byDue);
  const priority = kitPriority(kits, today);
  // Stable sort keeps each kit's own card order.
  const fresh = all
    .filter((i) => i.kind === "new")
    .sort((a, b) => (priority.get(a.kitId) ?? 0) - (priority.get(b.kitId) ?? 0));

  return {
    items: [...due.slice(0, MAX_DUE_PER_SESSION), ...fresh.slice(0, newLimit)],
    newItems: fresh,
    dueTotal: due.length,
    newTotal: fresh.length,
  };
}

/**
 * One kit's practice mode: every card, due first, then new (in kit order),
 * then cards not due yet (soonest first) for extra practice.
 */
export function buildKitQueue(kit: QueueKit, reviews: Map<string, SrsState>, now: Date): QueueItem[] {
  const all = classify(kit, reviews, now);
  return [
    ...all.filter((i) => i.kind === "due").sort(byDue),
    ...all.filter((i) => i.kind === "new"),
    ...all.filter((i) => i.kind === "ahead").sort(byDue),
  ];
}
