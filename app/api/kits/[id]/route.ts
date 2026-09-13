import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit } from "@/types/kit";

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  const { data, error } = await supabase.from("kits").select("*").eq("id", id).maybeSingle();
  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: error.message } }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Kit not found." } }, { status: 404 });
  }

  return NextResponse.json({ kit: data });
}

/**
 * Persists builder edits. The frontend owns the edit/reorder/add/delete
 * logic locally (for immediate-feeling interaction — Section 12) and
 * PATCHes the resulting kit_data here, debounced rather than per
 * keystroke. We re-validate against Appendix A before saving
 * (Section 13: "validate a generated kit against the expected structure
 * before saving it") so a malformed client-side edit can never corrupt
 * a stored kit.
 */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid JSON body." } }, { status: 400 });
  }

  const candidate = (body as { kit_data?: unknown }).kit_data;
  const result = safeValidateKit(candidate);
  if (!result.ok) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Kit failed structure validation.", issues: result.issues } },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("kits")
    .update({ kit_data: result.kit, title: `${result.kit.role.title} · ${result.kit.source.company}` })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ kit_data: result.kit });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  const { error } = await supabase.from("kits").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: error.message } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
