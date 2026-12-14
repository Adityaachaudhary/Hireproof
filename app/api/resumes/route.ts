import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  MAX_UPLOAD_BYTES,
  ResumeParseError,
  parseResumeFile,
  parseResumePaste,
} from "@/lib/resume/parseResume";
import type { ResumeSummary } from "@/types/gap";
import { GAP_MIGRATION_MESSAGE, isMissingSchemaError } from "@/lib/supabase/schemaErrors";

const MAX_RESUMES_PER_USER = 10;

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

function toSummary(row: { id: string; label: string; file_name: string | null; created_at: string; text: string }): ResumeSummary {
  return { id: row.id, label: row.label, file_name: row.file_name, created_at: row.created_at, chars: row.text.length };
}

function cleanLabel(label: unknown, fallback: string): string {
  const s = typeof label === "string" ? label.replace(/\s+/g, " ").trim() : "";
  return (s || fallback).slice(0, 120);
}

/** Lists the user's saved resumes (metadata only — never the full text). */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  const { data, error } = await supabase
    .from("resumes")
    .select("id, label, file_name, created_at, text")
    .order("created_at", { ascending: false });
  if (isMissingSchemaError(error)) return err("NOT_CONFIGURED", GAP_MIGRATION_MESSAGE, 500);
  if (error) return err("UNKNOWN_ERROR", "Couldn't load your resumes.", 500);

  return NextResponse.json({ resumes: (data ?? []).map(toSummary) });
}

/**
 * Saves a resume. Either multipart form data (`file` + optional `label`)
 * for PDF/DOCX uploads, or JSON `{ text, label }` for pasted text.
 * Only the extracted text is stored.
 */
export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  const { count, error: countError } = await supabase.from("resumes").select("id", { count: "exact", head: true });
  if (isMissingSchemaError(countError)) return err("NOT_CONFIGURED", GAP_MIGRATION_MESSAGE, 500);
  if ((count ?? 0) >= MAX_RESUMES_PER_USER) {
    return err("VALIDATION_FAILED", `You can keep up to ${MAX_RESUMES_PER_USER} resumes — delete one first.`, 400);
  }

  let text: string;
  let label: string;
  let fileName: string | null = null;

  try {
    const contentType = request.headers.get("content-type") ?? "";
    if (contentType.includes("multipart/form-data")) {
      const declaredLength = Number(request.headers.get("content-length") ?? 0);
      if (declaredLength > MAX_UPLOAD_BYTES + 64 * 1024) {
        return err("VALIDATION_FAILED", "That file is over 5 MB.", 413);
      }
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File)) return err("VALIDATION_FAILED", "No file was uploaded.", 400);
      if (file.size > MAX_UPLOAD_BYTES) return err("VALIDATION_FAILED", "That file is over 5 MB.", 413);
      fileName = file.name.slice(0, 255) || null;
      text = await parseResumeFile(new Uint8Array(await file.arrayBuffer()));
      label = cleanLabel(form.get("label"), file.name.replace(/\.[a-z0-9]+$/i, "") || "My resume");
    } else {
      let body: { text?: unknown; label?: unknown };
      try {
        body = await request.json();
      } catch {
        return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
      }
      if (typeof body.text !== "string") return err("VALIDATION_FAILED", "Resume text is required.", 400);
      text = parseResumePaste(body.text);
      label = cleanLabel(body.label, "Pasted resume");
    }
  } catch (e) {
    if (e instanceof ResumeParseError) return err("VALIDATION_FAILED", e.message, 400);
    return err("UNKNOWN_ERROR", "Couldn't process that resume.", 500);
  }

  const { data, error } = await supabase
    .from("resumes")
    .insert({ user_id: user.id, label, file_name: fileName, text })
    .select("id, label, file_name, created_at, text")
    .single();
  if (error || !data) return err("UNKNOWN_ERROR", "Couldn't save your resume.", 500);

  return NextResponse.json({ resume: toSummary(data) }, { status: 201 });
}
