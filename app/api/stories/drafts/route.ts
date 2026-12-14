import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { draftStoriesFromResume } from "@/lib/story/draftFromResume";
import { GAP_MIGRATION_MESSAGE, isMissingSchemaError } from "@/lib/supabase/schemaErrors";
import { PipelineError } from "@/lib/pipeline/errors";

// One LLM call with retries.
export const maxDuration = 60;

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Drafts STAR stories from one of the user's saved resumes. Body: { resume_id }.
 * Nothing is saved: the browser shows the drafts and the user picks.
 */
export async function POST(request: NextRequest) {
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

  const { data: resume, error } = await supabase.from("resumes").select("text").eq("id", body.resume_id).maybeSingle();
  if (isMissingSchemaError(error)) return err("NOT_CONFIGURED", GAP_MIGRATION_MESSAGE, 500);
  if (error) return err("UNKNOWN_ERROR", "Couldn't load that resume.", 500);
  if (!resume) return err("NOT_FOUND", "Resume not found.", 404);

  try {
    const drafts = await draftStoriesFromResume(resume.text);
    if (drafts.length === 0) {
      return err("LLM_INVALID_OUTPUT", "Couldn't draft stories grounded in that resume — try again, or write one yourself.", 502);
    }
    return NextResponse.json({ drafts });
  } catch (e) {
    if (e instanceof PipelineError && e.code === "LLM_RATE_LIMITED") {
      return err("LLM_RATE_LIMITED", "The AI is busy right now — try again in a minute.", 429);
    }
    return err("UNKNOWN_ERROR", "Couldn't draft stories right now — please try again.", 502);
  }
}
