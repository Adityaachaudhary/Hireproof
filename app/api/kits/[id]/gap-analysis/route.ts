import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit } from "@/types/kit";
import { GapAnalysisSchema } from "@/types/gap";
import { analyzeFit } from "@/lib/gap/analyzeFit";
import { GAP_MIGRATION_MESSAGE, isMissingSchemaError } from "@/lib/supabase/schemaErrors";

// One LLM call plus rules — comfortably under a minute even with retries.
export const maxDuration = 60;

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Runs the hybrid gap analysis for a kit against one of the user's resumes
 * and stores it in kits.gap_analysis. Body: { resume_id }.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: { resume_id?: unknown };
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }
  if (typeof body.resume_id !== "string" || !body.resume_id) {
    return err("VALIDATION_FAILED", "Choose a resume first.", 400);
  }

  // RLS scopes both reads to the signed-in user.
  const [{ data: kitRow, error: kitError }, { data: resume, error: resumeError }] = await Promise.all([
    supabase.from("kits").select("id, status, kit_data").eq("id", id).maybeSingle(),
    supabase.from("resumes").select("id, label, text").eq("id", body.resume_id).maybeSingle(),
  ]);
  if (isMissingSchemaError(resumeError)) return err("NOT_CONFIGURED", GAP_MIGRATION_MESSAGE, 500);
  if (kitError || resumeError) return err("UNKNOWN_ERROR", "Couldn't load the kit or resume.", 500);
  if (!kitRow || kitRow.status !== "ready" || !kitRow.kit_data) {
    return err("NOT_FOUND", "Kit not found or not ready yet.", 404);
  }
  if (!resume) return err("NOT_FOUND", "Resume not found.", 404);

  const parsed = safeValidateKit(kitRow.kit_data);
  if (!parsed.ok) return err("VALIDATION_FAILED", "This kit's data couldn't be read.", 500);
  const kit = parsed.kit;

  if (kit.role.requirements.length === 0) {
    return err("VALIDATION_FAILED", "This kit has no requirements to compare against.", 400);
  }

  const analysis = await analyzeFit({
    requirements: kit.role.requirements,
    resumeText: resume.text,
    resumeId: resume.id,
    resumeLabel: resume.label,
    roleTitle: kit.role.title,
    company: kit.source.company,
  });

  // Validate our own output before persisting, like kit_data.
  const checked = GapAnalysisSchema.safeParse(analysis);
  if (!checked.success) return err("UNKNOWN_ERROR", "The analysis came out malformed — please try again.", 500);

  const { error: updateError } = await supabase.from("kits").update({ gap_analysis: checked.data }).eq("id", id);
  if (isMissingSchemaError(updateError)) return err("NOT_CONFIGURED", GAP_MIGRATION_MESSAGE, 500);
  if (updateError) return err("UNKNOWN_ERROR", "Couldn't save the analysis.", 500);

  return NextResponse.json({ gap_analysis: checked.data });
}

/** Clears a kit's analysis. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  const { error } = await supabase.from("kits").update({ gap_analysis: null }).eq("id", id);
  if (error) return err("UNKNOWN_ERROR", "Couldn't clear the analysis.", 500);
  return NextResponse.json({ ok: true });
}
