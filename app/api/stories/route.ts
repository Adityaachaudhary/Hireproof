import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { MAX_STORIES_PER_USER, StoryInputSchema } from "@/types/story";
import { isMissingSchemaError, STORY_MIGRATION_MESSAGE } from "@/lib/supabase/schemaErrors";

const STORY_COLUMNS = "id, title, situation, task, action, result, competencies, source, created_at, updated_at";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/** Lists the user's stories, most recently edited first. */
export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  const { data, error } = await supabase.from("stories").select(STORY_COLUMNS).order("updated_at", { ascending: false });
  if (isMissingSchemaError(error)) return err("NOT_CONFIGURED", STORY_MIGRATION_MESSAGE, 500);
  if (error) return err("UNKNOWN_ERROR", "Couldn't load your stories.", 500);
  return NextResponse.json({ stories: data ?? [] });
}

/** Creates a story. Body: StoryInput. */
export async function POST(request: NextRequest) {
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

  const { count, error: countError } = await supabase.from("stories").select("id", { count: "exact", head: true });
  if (isMissingSchemaError(countError)) return err("NOT_CONFIGURED", STORY_MIGRATION_MESSAGE, 500);
  if ((count ?? 0) >= MAX_STORIES_PER_USER) {
    return err("VALIDATION_FAILED", `You can keep up to ${MAX_STORIES_PER_USER} stories — delete one first.`, 400);
  }

  const { data, error } = await supabase
    .from("stories")
    .insert({ ...parsed.data, user_id: user.id })
    .select(STORY_COLUMNS)
    .single();
  if (error || !data) return err("UNKNOWN_ERROR", "Couldn't save your story.", 500);
  return NextResponse.json({ story: data }, { status: 201 });
}
