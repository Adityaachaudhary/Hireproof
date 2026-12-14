import type { createClient } from "@/lib/supabase/server";
import { isMissingSchemaError } from "@/lib/supabase/schemaErrors";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const BASE_COLUMNS =
  "id, title, status, progress_step, error_message, input_days, created_at, input_company_url, kit_data";
const TRACKER_COLUMNS =
  ", interview_date, app_stage, app_stage_changed_at, app_applied_on, app_notes, app_history";

/**
 * The dashboard's kit rows, including application-tracker columns. If those
 * columns don't exist yet (migration 0004/0007 not applied), falls back to the
 * base columns so the dashboard still works; `trackerReady` is then false.
 */
export async function loadDashboardKits(
  supabase: Supabase
): Promise<{ rows: Record<string, unknown>[]; trackerReady: boolean }> {
  const full = await supabase
    .from("kits")
    .select(BASE_COLUMNS + TRACKER_COLUMNS)
    .order("created_at", { ascending: false });
  if (!full.error) return { rows: (full.data ?? []) as unknown as Record<string, unknown>[], trackerReady: true };
  if (!isMissingSchemaError(full.error)) return { rows: [], trackerReady: true };

  const base = await supabase.from("kits").select(BASE_COLUMNS).order("created_at", { ascending: false });
  return { rows: (base.data ?? []) as unknown as Record<string, unknown>[], trackerReady: false };
}
