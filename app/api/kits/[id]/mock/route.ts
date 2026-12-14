import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit } from "@/types/kit";
import { DAILY_FEEDBACK_LIMIT, MIN_ANSWER_WORDS, MockFeedbackSchema, MockSubmitSchema } from "@/types/mock";
import { countWords, splitOutline } from "@/lib/mock/text";
import { answerHash } from "@/lib/mock/hash";
import { generateFeedback } from "@/lib/mock/feedback";
import { PipelineError } from "@/lib/pipeline/errors";
import { isMissingSchemaError, MOCK_MIGRATION_MESSAGE } from "@/lib/supabase/schemaErrors";

// One Groq call (with the client's own retries on 429/5xx).
export const maxDuration = 60;

const ATTEMPT_COLUMNS = "id, question_id, parent_attempt_id, prompt, answer, mode, duration_sec, score, feedback, created_at";

function err(code: string, message: string, status: number) {
  return NextResponse.json({ error: { code, message } }, { status });
}

/**
 * Scores one mock-interview answer. Guards run cheapest-first so the single
 * Groq call is the last resort:
 *   1. too short → rejected (no call)
 *   2. identical answer already scored → stored feedback returned (no call)
 *   3. daily limit reached → rejected (no call)
 *   4. otherwise → exactly one Groq call, result validated and stored
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: kitId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return err("UNAUTHORIZED", "Sign in required.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return err("VALIDATION_FAILED", "Invalid JSON body.", 400);
  }
  const parsed = MockSubmitSchema.safeParse(body);
  if (!parsed.success) return err("VALIDATION_FAILED", parsed.error.issues[0]?.message ?? "Invalid answer.", 400);
  const input = parsed.data;
  const answer = input.answer.trim();

  // 1. Too short to be worth an AI review.
  if (countWords(answer) < MIN_ANSWER_WORDS) {
    return err("VALIDATION_FAILED", `Write at least ${MIN_ANSWER_WORDS} words — a real interview answer is longer.`, 400);
  }

  const { data: kitRow, error: kitError } = await supabase.from("kits").select("kit_data, status").eq("id", kitId).maybeSingle();
  if (kitError) return err("UNKNOWN_ERROR", "Couldn't load the kit.", 500);
  if (!kitRow || kitRow.status !== "ready") return err("NOT_FOUND", "Kit not found or not ready.", 404);
  const v = safeValidateKit(kitRow.kit_data);
  if (!v.ok) return err("VALIDATION_FAILED", "This kit's data couldn't be read.", 500);
  const kit = v.kit;

  const question = kit.questions.find((q) => q.id === input.question_id);
  if (!question) return err("NOT_FOUND", "That question isn't in this kit any more.", 404);

  // A follow-up answer is judged against the follow-up the AI asked.
  let prompt = question.prompt;
  let outlinePoints = splitOutline(question.answer_outline);
  if (input.parent_attempt_id) {
    const { data: parent, error: parentError } = await supabase
      .from("mock_attempts")
      .select("id, kit_id, question_id, parent_attempt_id, feedback")
      .eq("id", input.parent_attempt_id)
      .maybeSingle();
    if (isMissingSchemaError(parentError)) return err("NOT_CONFIGURED", MOCK_MIGRATION_MESSAGE, 500);
    const followUp = (parent?.feedback as { follow_up?: string | null } | undefined)?.follow_up;
    if (!parent || parent.kit_id !== kitId || parent.question_id !== question.id || parent.parent_attempt_id || !followUp) {
      return err("NOT_FOUND", "That follow-up question wasn't found.", 404);
    }
    prompt = followUp;
    outlinePoints = [];
  }

  // 2. Same answer to the same question → reuse the stored feedback.
  const hash = answerHash(kitId, `${question.id}:${input.parent_attempt_id ?? ""}`, answer);
  const { data: cached, error: cacheError } = await supabase
    .from("mock_attempts")
    .select(ATTEMPT_COLUMNS)
    .eq("answer_hash", hash)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (isMissingSchemaError(cacheError)) return err("NOT_CONFIGURED", MOCK_MIGRATION_MESSAGE, 500);
  if (cached) return NextResponse.json({ attempt: cached, cached: true, remaining_today: null });

  // 3. Daily limit on AI reviews (each one is a Groq call).
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count } = await supabase.from("mock_attempts").select("id", { count: "exact", head: true }).gte("created_at", since);
  const usedToday = count ?? 0;
  if (usedToday >= DAILY_FEEDBACK_LIMIT) {
    return err("LIMIT_REACHED", `You've used today's ${DAILY_FEEDBACK_LIMIT} AI reviews — come back tomorrow.`, 429);
  }

  // 4. The one Groq call.
  let feedback;
  try {
    feedback = await generateFeedback({
      prompt,
      category: question.category,
      outlinePoints,
      requirements: kit.role.requirements.filter((r) => question.requirement_ids.includes(r.id)).map((r) => r.text),
      roleTitle: kit.role.title,
      company: kit.source.company,
      answer,
      durationSec: input.duration_sec,
      isFollowUp: Boolean(input.parent_attempt_id),
    });
  } catch (e) {
    if (e instanceof PipelineError && e.code === "LLM_RATE_LIMITED") {
      return err("LLM_RATE_LIMITED", "The AI is busy right now — try again in a minute. Your answer is still here.", 429);
    }
    return err("UNKNOWN_ERROR", "Couldn't get feedback right now — please try again. Your answer is still here.", 502);
  }

  const checked = MockFeedbackSchema.safeParse(feedback);
  if (!checked.success) return err("UNKNOWN_ERROR", "The feedback came out malformed — please try again.", 502);

  const { data: attempt, error: insertError } = await supabase
    .from("mock_attempts")
    .insert({
      user_id: user.id,
      kit_id: kitId,
      question_id: question.id,
      parent_attempt_id: input.parent_attempt_id,
      prompt,
      answer,
      answer_hash: hash,
      mode: input.mode,
      duration_sec: input.duration_sec,
      score: checked.data.score,
      feedback: checked.data,
    })
    .select(ATTEMPT_COLUMNS)
    .single();
  if (insertError || !attempt) return err("UNKNOWN_ERROR", "Got feedback but couldn't save it — please try again.", 500);

  return NextResponse.json({ attempt, cached: false, remaining_today: DAILY_FEEDBACK_LIMIT - usedToday - 1 });
}
