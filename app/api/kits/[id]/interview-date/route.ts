import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isDayString } from "@/lib/practice/dates";
import { isMissingSchemaError, PRACTICE_MIGRATION_MESSAGE } from "@/lib/supabase/schemaErrors";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Sets or clears a kit's interview date. Body: { interview_date: "YYYY-MM-DD" | null }. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: { interview_date?: unknown };
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }

  const date = body.interview_date ?? null;
  if (date !== null) {
    if (!isDayString(date)) return err("VALIDATION_FAILED", "Use a date like 2026-12-31.", 400);
    const t = Date.parse(`${date}T00:00:00Z`);
    const now = Date.now();
    if (t < now - 2 * DAY_MS || t > now + 366 * DAY_MS) {
      return err("VALIDATION_FAILED", "Pick a date between today and a year from now.", 400);
    }
  }

  const { data, error } = await supabase
    .from("kits")
    .update({ interview_date: date })
    .eq("id", id)
    .select("interview_date")
    .maybeSingle();
  if (isMissingSchemaError(error)) return err("NOT_CONFIGURED", PRACTICE_MIGRATION_MESSAGE, 500);
  if (error) return err("UNKNOWN_ERROR", "Couldn't save the interview date.", 500);
  if (!data) return err("NOT_FOUND", "Kit not found.", 404);
  return NextResponse.json({ interview_date: data.interview_date });
}
