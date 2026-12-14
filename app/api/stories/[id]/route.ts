import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { StoryInputSchema } from "@/types/story";

const STORY_COLUMNS = "id, title, situation, task, action, result, competencies, source, created_at, updated_at";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Replaces a story's content. Body: StoryInput. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }
  const parsed = StoryInputSchema.safeParse(body);
  if (!parsed.success) {
    return err("VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "That story isn't valid.", 400);
  }

  // `source` records where the story came from; editing doesn't change it.
  const { source: _source, ...content } = parsed.data;
  void _source;

  // RLS limits this to the user's own row.
  const { data, error } = await supabase
    .from("stories")
    .update({ ...content, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select(STORY_COLUMNS)
    .maybeSingle();
  if (error) return err("UNKNOWN_ERROR", "Couldn't save your story.", 500);
  if (!data) return err("NOT_FOUND", "Story not found.", 404);
  return NextResponse.json({ story: data });
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  const { error } = await supabase.from("stories").delete().eq("id", id);
  if (error) return err("UNKNOWN_ERROR", "Couldn't delete that story.", 500);
  return NextResponse.json({ ok: true });
}
