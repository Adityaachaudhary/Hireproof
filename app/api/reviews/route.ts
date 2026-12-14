import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit } from "@/types/kit";
import {
  ReviewBatchSchema,
  applyReviews,
  isPlausibleDay,
  type KitForReview,
} from "@/lib/practice/applyReviews";
import { reviewKey } from "@/lib/practice/queue";
import type { SrsState } from "@/lib/practice/srs";
import { isMissingSchemaError, PRACTICE_MIGRATION_MESSAGE } from "@/lib/supabase/schemaErrors";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Saves a batch of flashcard ratings (up to 50) in one request: computes
 * the spaced-repetition schedule server-side, keeps kit_data confidence in
 * step, and records today as a practice day. The browser buffers ratings
 * and sends them every 10 cards / at the end of a round, instead of one
 * request per card.
 *
 * Body: { day: "YYYY-MM-DD" (client's local date), reviews: [{ kit_id, card_id, rating 1-5, reviewed_at? }] }
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }
  const parsed = ReviewBatchSchema.safeParse(body);
  if (!parsed.success) return err("VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "Invalid reviews.", 400);
  const now = new Date();
  const { day, reviews } = parsed.data;
  if (!isPlausibleDay(day, now)) return err("VALIDATION_FAILED", "day is too far from today.", 400);

  const kitIds = [...new Set(reviews.map((r) => r.kit_id))];
  const cardIds = [...new Set(reviews.map((r) => r.card_id))];

  // RLS scopes both reads to the user's own rows.
  const [kitsRes, reviewsRes] = await Promise.all([
    supabase.from("kits").select("id, interview_date, kit_data").in("id", kitIds),
    supabase
      .from("card_reviews")
      .select("kit_id, card_id, ease, interval_days, reps, lapses, last_rating, last_reviewed_at, due_at")
      .in("kit_id", kitIds)
      .in("card_id", cardIds),
  ]);
  if (isMissingSchemaError(kitsRes.error) || isMissingSchemaError(reviewsRes.error)) {
    return err("NOT_CONFIGURED", PRACTICE_MIGRATION_MESSAGE, 500);
  }
  if (kitsRes.error || reviewsRes.error) return err("UNKNOWN_ERROR", "Couldn't load your cards.", 500);

  const kits = new Map<string, KitForReview>();
  for (const row of kitsRes.data ?? []) {
    const v = safeValidateKit(row.kit_data);
    if (v.ok) kits.set(row.id, { id: row.id, interview_date: row.interview_date, kit: v.kit });
  }
  const existing = new Map<string, SrsState>(
    (reviewsRes.data ?? []).map((r) => [reviewKey(r.kit_id, r.card_id), r as SrsState])
  );

  const result = applyReviews(reviews, kits, existing, now);
  if (result.applied === 0) return err("NOT_FOUND", "None of those cards exist any more.", 404);

  const { error: upsertError } = await supabase
    .from("card_reviews")
    .upsert(result.upserts.map((u) => ({ ...u, user_id: user.id })), { onConflict: "kit_id,card_id" });
  if (upsertError) return err("UNKNOWN_ERROR", "Couldn't save your progress.", 500);

  // Usually one kit per batch (a kit's practice mode); a few for Today's review.
  await Promise.all(
    [...result.kits].map(([kitId, kit]) => supabase.from("kits").update({ kit_data: kit }).eq("id", kitId))
  );

  // Streak bookkeeping: add this batch to today's count.
  const { data: dayRow } = await supabase.from("practice_days").select("reviews").eq("day", day).maybeSingle();
  await supabase
    .from("practice_days")
    .upsert({ user_id: user.id, day, reviews: (dayRow?.reviews ?? 0) + result.applied }, { onConflict: "user_id,day" });

  return NextResponse.json({ saved: result.applied });
}
