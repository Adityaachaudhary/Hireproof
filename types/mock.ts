import { z } from "zod";

/** Mock interview feedback (docs/features/mock-interview.md). Stored in mock_attempts.feedback. */

export const StarCheckSchema = z.object({
  situation: z.boolean(),
  task: z.boolean(),
  action: z.boolean(),
  result: z.boolean(),
});
export type StarCheck = z.infer<typeof StarCheckSchema>;

/** Numbers computed locally from the answer text: no AI involved. */
export const AnswerMetricsSchema = z.object({
  words: z.number().int().nonnegative(),
  filler_words: z.number().int().nonnegative(),
  top_fillers: z.array(z.string()).max(3),
  duration_sec: z.number().int().nonnegative().nullable(),
  words_per_minute: z.number().int().nonnegative().nullable(),
});
export type AnswerMetrics = z.infer<typeof AnswerMetricsSchema>;

export const MockFeedbackSchema = z.object({
  version: z.literal(1),
  score: z.number().int().min(0).max(10),
  verdict: z.string().max(300),
  /** The question's expected points, split from answer_outline in code. */
  outline_points: z.array(z.string()),
  /** Indexes into outline_points the answer covered (validated in code). */
  covered: z.array(z.number().int().nonnegative()),
  strengths: z.array(z.string().max(300)).max(3),
  improvements: z.array(z.string().max(300)).max(3),
  /** Behavioural questions only. */
  star: StarCheckSchema.nullable(),
  /** Verbatim line from the answer the model liked most; dropped if not in the answer. */
  best_line: z.string().max(400).nullable(),
  /** One realistic follow-up question; null on follow-up attempts. */
  follow_up: z.string().max(400).nullable(),
  metrics: AnswerMetricsSchema,
});
export type MockFeedback = z.infer<typeof MockFeedbackSchema>;

export interface MockAttempt {
  id: string;
  question_id: string;
  parent_attempt_id: string | null;
  prompt: string;
  answer: string;
  mode: "text" | "voice";
  duration_sec: number | null;
  score: number;
  feedback: MockFeedback;
  created_at: string;
}

export const MIN_ANSWER_WORDS = 25;
export const MAX_ANSWER_CHARS = 12000;
/** Feedback calls (= Groq calls) per user per rolling 24 hours. */
export const DAILY_FEEDBACK_LIMIT = 40;

export const MockSubmitSchema = z.object({
  question_id: z.string().min(1).max(64),
  answer: z.string().max(MAX_ANSWER_CHARS),
  mode: z.enum(["text", "voice"]).default("text"),
  duration_sec: z.number().int().min(0).max(7200).nullable().default(null),
  /** Answering the follow-up of this attempt. */
  parent_attempt_id: z.string().uuid().nullable().default(null),
});
export type MockSubmit = z.infer<typeof MockSubmitSchema>;
