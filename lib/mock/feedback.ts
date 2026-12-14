import { callGroqJSON } from "@/lib/pipeline/groqClient";
import { verifyEvidence } from "@/lib/gap/evidence";
import { answerMetrics } from "@/lib/mock/text";
import type { MockFeedback, StarCheck } from "@/types/mock";

/**
 * Mock interview feedback: exactly ONE Groq call per submitted answer.
 * The model scores the answer against the question's outline points; code
 * then validates everything it returns (indexes, quotes, lengths, score).
 */

export interface FeedbackInput {
  prompt: string;
  category: string;
  outlinePoints: string[];
  requirements: string[];
  roleTitle: string;
  company: string;
  answer: string;
  durationSec: number | null;
  /** Follow-up attempts get no further follow-up. */
  isFollowUp: boolean;
}

/** Raw, untrusted model output. */
export interface RawFeedback {
  score?: unknown;
  verdict?: unknown;
  covered?: unknown;
  strengths?: unknown;
  improvements?: unknown;
  star?: unknown;
  best_line?: unknown;
  follow_up?: unknown;
}

export type FeedbackGenerator = (input: FeedbackInput) => Promise<RawFeedback>;

const MAX_ANSWER_CHARS_FOR_MODEL = 8000;

const SYSTEM_PROMPT = `You are an experienced interviewer giving feedback on a candidate's answer in a mock interview.

Judge the answer against the question, the expected points, and the role. Be specific and honest, but encouraging. Speak to the candidate as "you".

Return:
- "score": integer 0-10. 9-10 = would impress a strong interviewer; 7-8 = solid; 5-6 = acceptable but thin; 3-4 = weak; 0-2 = off-topic or empty.
- "verdict": one sentence summary of the answer.
- "covered": indexes (numbers) of the expected points the answer genuinely addresses. Only include a point if the answer really covers it.
- "strengths": up to 3 short, specific things done well.
- "improvements": up to 3 short, specific, actionable fixes (what to add or change).
- "star": for behavioural questions only, { "situation": bool, "task": bool, "action": bool, "result": bool } — whether each STAR part is clearly present. For other questions, null.
- "best_line": the single strongest sentence from the answer, copied EXACTLY, or "" if none.
- "follow_up": one realistic follow-up question an interviewer would ask next, probing the weakest part of the answer. Use "" if told not to ask one.

Respond ONLY with JSON: { "score": number, "verdict": string, "covered": number[], "strengths": string[], "improvements": string[], "star": object|null, "best_line": string, "follow_up": string }`;

export const generateFeedbackWithAI: FeedbackGenerator = (input) => {
  const points =
    input.outlinePoints.length > 0
      ? input.outlinePoints.map((p, i) => `${i}. ${p}`).join("\n")
      : "(none given — judge on relevance, depth and clarity)";
  const userPrompt = `Role: ${input.roleTitle} at ${input.company}
Question category: ${input.category}
Question: ${input.prompt}
${input.requirements.length ? `Requirements this question tests:\n${input.requirements.map((r) => `- ${r}`).join("\n")}\n` : ""}
Expected points:
${points}

${input.isFollowUp ? "This is the candidate's answer to a follow-up question. Do NOT ask another follow-up (return \"\")." : "Ask one follow-up question."}

Candidate's answer:
"""
${input.answer.slice(0, MAX_ANSWER_CHARS_FOR_MODEL)}
"""`;
  return callGroqJSON<RawFeedback>({ systemPrompt: SYSTEM_PROMPT, userPrompt, temperature: 0.2 });
};

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

function strList(v: unknown, max: number, count: number): string[] {
  return Array.isArray(v) ? v.map((x) => str(x, max)).filter(Boolean).slice(0, count) : [];
}

function parseStar(v: unknown): StarCheck | null {
  if (!v || typeof v !== "object") return null;
  const o = v as Record<string, unknown>;
  return { situation: o.situation === true, task: o.task === true, action: o.action === true, result: o.result === true };
}

/** Turns untrusted model output into stored feedback. Never trusts indexes, quotes or the score blindly. */
export function validateFeedback(raw: RawFeedback, input: FeedbackInput): MockFeedback {
  const n = input.outlinePoints.length;
  const covered = Array.isArray(raw.covered)
    ? [...new Set(raw.covered.map((x) => Number(x)).filter((x) => Number.isInteger(x) && x >= 0 && x < n))].sort((a, b) => a - b)
    : [];

  let score = Math.round(Number(raw.score));
  if (!Number.isFinite(score)) score = 0;
  score = Math.max(0, Math.min(10, score));
  // Keep the score consistent with the checklist: covering nothing can't be a strong answer.
  if (n > 0 && covered.length === 0) score = Math.min(score, 3);

  const bestLine = str(raw.best_line, 400);
  const followUp = input.isFollowUp ? "" : str(raw.follow_up, 400);

  return {
    version: 1,
    score,
    verdict: str(raw.verdict, 300) || "Feedback below.",
    outline_points: input.outlinePoints,
    covered,
    strengths: strList(raw.strengths, 300, 3),
    improvements: strList(raw.improvements, 300, 3),
    star: input.category === "behavioural" ? parseStar(raw.star) : null,
    best_line: bestLine && verifyEvidence(bestLine, input.answer) ? bestLine : null,
    follow_up: followUp || null,
    metrics: answerMetrics(input.answer, input.durationSec),
  };
}

export async function generateFeedback(
  input: FeedbackInput,
  generate: FeedbackGenerator = generateFeedbackWithAI
): Promise<MockFeedback> {
  return validateFeedback(await generate(input), input);
}
