import { describe, expect, it } from "vitest";
import type { Flashcard, Kit } from "@/types/kit";
import { initialState, review, stateFromLegacy, type SrsState } from "@/lib/practice/srs";
import { addDays, computeStreak, daysBetween, interviewCountdown, isDayString } from "@/lib/practice/dates";
import {
  MAX_DUE_PER_SESSION,
  NEW_CARDS_PER_SESSION,
  buildKitQueue,
  buildTodayQueue,
  indexReviews,
  type QueueKit,
  type ReviewRow,
} from "@/lib/practice/queue";
import { ReviewBatchSchema, applyReviews, isPlausibleDay, reviewTime, type KitForReview } from "@/lib/practice/applyReviews";

const NOW = new Date("2026-12-14T10:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const KIT_A = "11111111-1111-4111-8111-111111111111";
const KIT_B = "22222222-2222-4222-8222-222222222222";

function card(id: string, extra: Partial<Flashcard> = {}): Flashcard {
  return {
    id,
    front: `front ${id}`,
    back: `back ${id}`,
    requirement_ids: [],
    state: "generated",
    generation_batch: 0,
    confidence: null,
    last_reviewed_at: null,
    ...extra,
  };
}

function dueIn(ms: number, extra: Partial<SrsState> = {}): SrsState {
  return { ...initialState(NOW), reps: 1, interval_days: 1, due_at: new Date(NOW.getTime() + ms).toISOString(), ...extra };
}

function row(kitId: string, cardId: string, state: SrsState): ReviewRow {
  return { kit_id: kitId, card_id: cardId, ...state };
}

describe("srs.review", () => {
  it("grows the interval on good ratings: 1 day, 3 days, then × ease", () => {
    const s1 = review(null, 4, NOW);
    expect(s1.interval_days).toBe(1);
    const s2 = review(s1, 4, new Date(Date.parse(s1.due_at)));
    expect(s2.interval_days).toBe(3);
    const s3 = review(s2, 4, new Date(Date.parse(s2.due_at)));
    expect(s3.interval_days).toBe(Math.round(3 * s3.ease));
    expect(s3.reps).toBe(3);
  });

  it("a low rating resets reps, counts a lapse and brings the card back in 10 minutes", () => {
    const good = review(review(null, 5, NOW), 5, NOW);
    const lapsed = review(good, 1, NOW);
    expect(lapsed.reps).toBe(0);
    expect(lapsed.lapses).toBe(1);
    expect(Date.parse(lapsed.due_at) - NOW.getTime()).toBe(10 * 60 * 1000);
  });

  it("adjusts ease within bounds", () => {
    let s: SrsState | null = null;
    for (let i = 0; i < 20; i++) s = review(s, 1, NOW);
    expect(s!.ease).toBe(1.3);
    let t: SrsState | null = null;
    for (let i = 0; i < 40; i++) t = review(t, 5, NOW);
    expect(t!.ease).toBeLessThanOrEqual(5);
    expect(review(null, 3, NOW).ease).toBeLessThan(2.5);
    expect(review(null, 5, NOW).ease).toBeGreaterThan(2.5);
  });

  it("never schedules past the interview, but keeps at least half a day", () => {
    const s = review(dueIn(0, { reps: 4, interval_days: 20 }), 5, NOW, "2026-12-17");
    expect(Date.parse(s.due_at)).toBeLessThanOrEqual(Date.parse("2026-12-17T00:00:00Z"));
    const tomorrow = review(dueIn(0, { reps: 4, interval_days: 20 }), 5, NOW, "2026-12-14");
    // Interview already started (today): no cap applies.
    expect(tomorrow.interval_days).toBeGreaterThan(20);
    const close = review(dueIn(0, { reps: 4, interval_days: 20 }), 5, NOW, "2026-12-15");
    expect(Date.parse(close.due_at) - NOW.getTime()).toBeGreaterThanOrEqual(DAY / 2);
  });

  it("infers a schedule for cards rated before spaced repetition existed", () => {
    const confident = stateFromLegacy(5, "2026-12-10T10:00:00Z", NOW);
    expect(confident.due_at).toBe("2026-12-13T10:00:00.000Z");
    const shaky = stateFromLegacy(2, "2026-12-10T10:00:00Z", NOW);
    expect(shaky.lapses).toBe(1);
    expect(shaky.due_at).toBe("2026-12-10T10:00:00.000Z");
  });
});

describe("dates", () => {
  it("validates and does arithmetic on day strings", () => {
    expect(isDayString("2026-12-14")).toBe(true);
    expect(isDayString("2026-13-40")).toBe(false);
    expect(isDayString("14/12/2026")).toBe(false);
    expect(daysBetween("2026-12-14", "2026-12-20")).toBe(6);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("counts a streak through today, or through yesterday if today isn't done yet", () => {
    const days = ["2026-12-11", "2026-12-12", "2026-12-13"];
    expect(computeStreak(days, "2026-12-14")).toEqual({ current: 3, practisedToday: false });
    expect(computeStreak([...days, "2026-12-14"], "2026-12-14")).toEqual({ current: 4, practisedToday: true });
    expect(computeStreak(["2026-12-10"], "2026-12-14").current).toBe(0);
    expect(computeStreak([], "2026-12-14").current).toBe(0);
  });

  it("maps an interview date onto the study plan (plan ends the day before)", () => {
    // 5-day plan, interview Saturday 2026-12-19.
    expect(interviewCountdown("2026-12-19", 5, "2026-12-14")).toEqual({ status: "active", daysLeft: 5, day: 1, totalDays: 5 });
    expect(interviewCountdown("2026-12-19", 5, "2026-12-18")).toMatchObject({ status: "active", day: 5 });
    expect(interviewCountdown("2026-12-19", 5, "2026-12-10")).toEqual({ status: "before-plan", daysLeft: 9, startsIn: 4 });
    expect(interviewCountdown("2026-12-19", 5, "2026-12-19")).toEqual({ status: "today" });
    expect(interviewCountdown("2026-12-19", 5, "2026-12-21")).toEqual({ status: "past", daysAgo: 2 });
    expect(interviewCountdown(null, 5, "2026-12-14")).toEqual({ status: "none" });
  });
});

describe("queues", () => {
  const kitA: QueueKit = { id: KIT_A, title: "A", interview_date: "2026-12-30", flashcards: [card("f1"), card("f2"), card("f3")] };
  const kitB: QueueKit = { id: KIT_B, title: "B", interview_date: "2026-12-16", flashcards: [card("f1"), card("f2")] };

  it("Today: due cards (oldest first), then new cards from the soonest interview", () => {
    const reviews = indexReviews([
      row(KIT_A, "f1", dueIn(-2 * DAY)),
      row(KIT_A, "f2", dueIn(-1 * DAY)),
      row(KIT_B, "f1", dueIn(2 * DAY)), // not due
    ]);
    const q = buildTodayQueue([kitA, kitB], reviews, NOW, "2026-12-14");
    expect(q.items.map((i) => `${i.kitTitle}:${i.card.id}:${i.kind}`)).toEqual([
      "A:f1:due",
      "A:f2:due",
      "B:f2:new", // kit B's interview is sooner
      "A:f3:new",
    ]);
    expect(q.dueTotal).toBe(2);
    expect(q.newTotal).toBe(2);
  });

  it("Today caps new cards per session and due cards per session", () => {
    const many: QueueKit = {
      id: KIT_A,
      title: "A",
      interview_date: null,
      flashcards: Array.from({ length: 80 }, (_, i) => card(`f${i}`)),
    };
    expect(buildTodayQueue([many], new Map(), NOW, "2026-12-14").items).toHaveLength(NEW_CARDS_PER_SESSION);
    const allDue = indexReviews(many.flashcards.map((f, i) => row(KIT_A, f.id, dueIn(-i * 1000))));
    const q = buildTodayQueue([many], allDue, NOW, "2026-12-14");
    expect(q.items).toHaveLength(MAX_DUE_PER_SESSION);
    expect(q.dueTotal).toBe(80);
  });

  it("treats legacy-rated cards as scheduled, not new", () => {
    const legacy: QueueKit = {
      id: KIT_A,
      title: "A",
      interview_date: null,
      flashcards: [card("old", { confidence: 5, last_reviewed_at: "2026-12-13T09:00:00Z" })],
    };
    const q = buildTodayQueue([legacy], new Map(), NOW, "2026-12-14");
    expect(q.items).toHaveLength(0);
    expect(q.newTotal).toBe(0);
  });

  it("kit practice: due, then new in kit order, then not-yet-due soonest first", () => {
    const kit: QueueKit = { id: KIT_A, title: "A", interview_date: null, flashcards: [card("n1"), card("a1"), card("d1"), card("a2"), card("n2")] };
    const reviews = indexReviews([
      row(KIT_A, "d1", dueIn(-DAY)),
      row(KIT_A, "a1", dueIn(3 * DAY)),
      row(KIT_A, "a2", dueIn(1 * DAY)),
    ]);
    expect(buildKitQueue(kit, reviews, NOW).map((i) => i.card.id)).toEqual(["d1", "n1", "n2", "a2", "a1"]);
  });
});

describe("applyReviews", () => {
  function kitData(cards: Flashcard[]): Kit {
    return {
      source: { company: "Acme", company_url: "", role: "Eng", location: "", jd_chars: 0, researched_at: "", pages_used: [] },
      company_brief: { summary: "", what_they_do: "", sources: [] },
      role: { title: "Eng", seniority: "", responsibilities: [], requirements: [] },
      questions: [],
      flashcards: cards,
      schedule: { days_available: 1, days: [] },
      coverage: { uncovered_requirement_ids: [], passes: 0 },
    };
  }
  const kits = new Map<string, KitForReview>([
    [KIT_A, { id: KIT_A, interview_date: null, kit: kitData([card("f1"), card("f2")]) }],
  ]);

  it("computes schedules server-side, updates kit confidence and skips unknown cards", () => {
    const out = applyReviews(
      [
        { kit_id: KIT_A, card_id: "f1", rating: 4 },
        { kit_id: KIT_A, card_id: "nope", rating: 5 },
        { kit_id: KIT_B, card_id: "f1", rating: 5 },
      ],
      kits,
      new Map(),
      NOW
    );
    expect(out.applied).toBe(1);
    expect(out.upserts).toHaveLength(1);
    expect(out.upserts[0]).toMatchObject({ kit_id: KIT_A, card_id: "f1", reps: 1, interval_days: 1 });
    expect(out.kits.get(KIT_A)?.flashcards.find((f) => f.id === "f1")?.confidence).toBe(4);
    expect(out.kits.get(KIT_A)?.flashcards.find((f) => f.id === "f2")?.confidence).toBeNull();
  });

  it("chains repeated reviews of the same card within one batch", () => {
    const out = applyReviews(
      [
        { kit_id: KIT_A, card_id: "f1", rating: 1 },
        { kit_id: KIT_A, card_id: "f1", rating: 4 },
      ],
      kits,
      new Map(),
      NOW
    );
    expect(out.upserts).toHaveLength(1);
    expect(out.upserts[0]).toMatchObject({ lapses: 1, reps: 1, last_rating: 4 });
    expect(out.applied).toBe(2);
  });

  it("validates batches and bounds client clocks", () => {
    expect(ReviewBatchSchema.safeParse({ day: "2026-12-14", reviews: [] }).success).toBe(false);
    expect(ReviewBatchSchema.safeParse({ day: "2026-12-14", reviews: [{ kit_id: KIT_A, card_id: "f1", rating: 6 }] }).success).toBe(false);
    expect(ReviewBatchSchema.safeParse({ day: "bad", reviews: [{ kit_id: KIT_A, card_id: "f1", rating: 3 }] }).success).toBe(false);
    expect(isPlausibleDay("2026-12-15", NOW)).toBe(true);
    expect(isPlausibleDay("2026-12-17", NOW)).toBe(false);
    expect(reviewTime("2027-01-01T00:00:00Z", NOW)).toEqual(NOW);
    expect(reviewTime("2026-12-14T09:00:00Z", NOW).toISOString()).toBe("2026-12-14T09:00:00.000Z");
    expect(reviewTime(undefined, NOW)).toEqual(NOW);
  });
});
