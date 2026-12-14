import type { SupabaseClient } from "@supabase/supabase-js";
import { safeValidateKit } from "@/types/kit";
import type { QueueKit, ReviewRow } from "@/lib/practice/queue";

/**
 * Server-side loaders for the daily loop. Each is one query. If migration
 * 0004 hasn't been applied they return empty results, so practice keeps
 * working (every card just counts as new).
 */

const REVIEW_COLUMNS = "kit_id, card_id, ease, interval_days, reps, lapses, last_rating, last_reviewed_at, due_at";
const MAX_REVIEW_ROWS = 5000;

export async function loadReviews(supabase: SupabaseClient, kitId?: string): Promise<ReviewRow[]> {
  let query = supabase.from("card_reviews").select(REVIEW_COLUMNS).limit(MAX_REVIEW_ROWS);
  if (kitId) query = query.eq("kit_id", kitId);
  const { data, error } = await query;
  if (error) return [];
  return (data ?? []) as ReviewRow[];
}

/** Practice days in the last ~4 months (enough for any realistic streak). */
export async function loadPracticeDays(supabase: SupabaseClient): Promise<string[]> {
  const since = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const { data, error } = await supabase.from("practice_days").select("day").gte("day", since);
  if (error) return [];
  return (data ?? []).map((r) => r.day as string);
}

/** Ready kits, reduced to what a review queue needs (no brief/questions sent to the browser). */
export async function loadQueueKits(supabase: SupabaseClient): Promise<QueueKit[]> {
  const withDate = await supabase
    .from("kits")
    .select("id, title, interview_date, kit_data")
    .eq("status", "ready")
    .order("created_at", { ascending: false });
  // Before migration 0004 there's no interview_date column: fall back.
  const res = withDate.error
    ? await supabase.from("kits").select("id, title, kit_data").eq("status", "ready").order("created_at", { ascending: false })
    : withDate;

  const kits: QueueKit[] = [];
  for (const row of (res.data ?? []) as { id: string; title: string | null; interview_date?: string | null; kit_data: unknown }[]) {
    const v = safeValidateKit(row.kit_data);
    if (!v.ok || v.kit.flashcards.length === 0) continue;
    kits.push({
      id: row.id,
      title: row.title ?? `${v.kit.role.title} · ${v.kit.source.company}`,
      interview_date: row.interview_date ?? null,
      flashcards: v.kit.flashcards,
    });
  }
  return kits;
}
