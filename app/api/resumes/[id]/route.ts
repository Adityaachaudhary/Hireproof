import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Deletes one of the user's resumes. Analyses already run keep their copied evidence. */
export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  // RLS restricts this to the user's own rows.
  const { error } = await supabase.from("resumes").delete().eq("id", id);
  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: "Couldn't delete that resume." } }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
