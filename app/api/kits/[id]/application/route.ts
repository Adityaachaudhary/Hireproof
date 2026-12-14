import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isMissingSchemaError, TRACKER_MIGRATION_MESSAGE } from "@/lib/supabase/schemaErrors";
import { ApplicationPatchSchema, applicationFromRow } from "@/types/application";
import { buildApplicationUpdate } from "@/lib/application/tracker";
import { isDayString } from "@/lib/practice/dates";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

const APP_COLUMNS = "app_stage, app_stage_changed_at, app_applied_on, app_notes, app_history";

/**
 * Updates a kit's application tracking fields. No AI calls.
 * Body: { stage?, applied_on?: "YYYY-MM-DD" | null, notes?, today?: "YYYY-MM-DD" }
 * `today` is the browser's local date, used to fill applied_on on the first move out of "saved".
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }

  const { today, ...rest } = body ?? {};
  const parsed = ApplicationPatchSchema.safeParse(rest);
  if (!parsed.success) {
    return err("VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "Invalid update.", 400);
  }
  if (parsed.data.applied_on && !isDayString(parsed.data.applied_on)) {
    return err("VALIDATION_FAILED", "Use a real date like 2026-12-31.", 400);
  }

  // RLS limits this to the user's own kits; a foreign id simply isn't found.
  const { data: row, error: readError } = await supabase
    .from("kits")
    .select(APP_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (isMissingSchemaError(readError)) return err("NOT_CONFIGURED", TRACKER_MIGRATION_MESSAGE, 500);
  if (readError) return err("UNKNOWN_ERROR", "Couldn't load the application.", 500);
  if (!row) return err("NOT_FOUND", "Kit not found.", 404);

  const current = applicationFromRow(row);
  const update = buildApplicationUpdate(
    current,
    parsed.data,
    new Date().toISOString(),
    isDayString(today) ? today : undefined
  );
  if (Object.keys(update).length === 0) return NextResponse.json({ application: current });

  const { data: saved, error: writeError } = await supabase
    .from("kits")
    .update(update)
    .eq("id", id)
    .select(APP_COLUMNS)
    .maybeSingle();
  if (isMissingSchemaError(writeError)) return err("NOT_CONFIGURED", TRACKER_MIGRATION_MESSAGE, 500);
  if (writeError) return err("UNKNOWN_ERROR", "Couldn't save the application.", 500);
  if (!saved) return err("NOT_FOUND", "Kit not found.", 404);

  return NextResponse.json({ application: applicationFromRow(saved) });
}
