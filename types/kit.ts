import { z } from "zod";

/**
 * Appendix A — Kit Structure (exact per assessment brief).
 *
 * Field names below match the brief verbatim. The only additions are
 * `state` and `generation_batch` on requirements/questions/flashcards,
 * which the brief explicitly permits ("you may extend it where that
 * genuinely helps"). These two fields are what make "regenerate one
 * section without losing edits elsewhere" possible — see
 * lib/pipeline/builderState.ts for how they're used.
 *
 *   state:            "generated" -> untouched output from the pipeline
 *                      "edited"    -> user modified a generated item
 *                      "manual"    -> user created it from scratch
 *   generation_batch:  which coverage pass / regeneration call produced
 *                      this item. Used to know which "generated" items
 *                      are safe to replace on a regen and which are stale.
 */

export const ItemStateSchema = z.enum(["generated", "edited", "manual"]);
export type ItemState = z.infer<typeof ItemStateSchema>;

export const RequirementKindSchema = z.enum(["technical", "behavioural", "domain"]);
export const RequirementPrioritySchema = z.enum(["must", "nice"]);

export const RequirementSchema = z.object({
  id: z.string().min(1),
  text: z.string().min(1),
  kind: RequirementKindSchema,
  priority: RequirementPrioritySchema,
  state: ItemStateSchema.default("generated"),
  generation_batch: z.number().int().nonnegative().default(0),
});
export type Requirement = z.infer<typeof RequirementSchema>;

export const QuestionCategorySchema = z.enum([
  "technical",
  "behavioural",
  "system-design",
  "company-fit",
]);

export const QuestionSchema = z.object({
  id: z.string().min(1),
  requirement_ids: z.array(z.string()),
  category: QuestionCategorySchema,
  prompt: z.string().min(1),
  answer_outline: z.string(),
  difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  state: ItemStateSchema.default("generated"),
  generation_batch: z.number().int().nonnegative().default(0),
});
export type Question = z.infer<typeof QuestionSchema>;

export const FlashcardSchema = z.object({
  id: z.string().min(1),
  front: z.string().min(1),
  back: z.string().min(1),
  requirement_ids: z.array(z.string()),
  state: ItemStateSchema.default("generated"),
  generation_batch: z.number().int().nonnegative().default(0),
  // Practice-mode extension fields (Section 7). 1 = least confident, 5 = most.
  confidence: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]).nullable().default(null),
  last_reviewed_at: z.string().nullable().default(null),
});
export type Flashcard = z.infer<typeof FlashcardSchema>;

export const ScheduleDaySchema = z.object({
  day: z.number().int().positive(),
  focus: z.string(),
  question_ids: z.array(z.string()),
  minutes: z.number().int().nonnegative(),
});

export const ScheduleSchema = z.object({
  days_available: z.number().int().positive(),
  days: z.array(ScheduleDaySchema),
});
export type Schedule = z.infer<typeof ScheduleSchema>;

export const CoverageSchema = z.object({
  uncovered_requirement_ids: z.array(z.string()),
  passes: z.number().int().nonnegative(),
});

export const SourceSchema = z.object({
  company: z.string(),
  company_url: z.string(),
  role: z.string(), // role *title string* here, distinct from the `role` object below (matches brief exactly)
  location: z.string(),
  jd_chars: z.number().int().nonnegative(),
  researched_at: z.string(), // ISO timestamp
  pages_used: z.array(z.string()),
});

export const CompanyBriefSchema = z.object({
  summary: z.string(),
  what_they_do: z.string(),
  sources: z.array(z.string()),
});

export const RoleSchema = z.object({
  title: z.string(),
  seniority: z.string(),
  responsibilities: z.array(z.string()),
  requirements: z.array(RequirementSchema),
});

export const KitSchema = z.object({
  source: SourceSchema,
  company_brief: CompanyBriefSchema,
  role: RoleSchema,
  questions: z.array(QuestionSchema),
  flashcards: z.array(FlashcardSchema),
  schedule: ScheduleSchema,
  coverage: CoverageSchema,
});
export type Kit = z.infer<typeof KitSchema>;

/** Validates a kit against Appendix A. Throws a ZodError with full path info on failure. */
export function validateKit(candidate: unknown): Kit {
  return KitSchema.parse(candidate);
}

/** Non-throwing variant — returns { ok, kit | issues } for pipeline error handling. */
export function safeValidateKit(candidate: unknown) {
  const result = KitSchema.safeParse(candidate);
  if (result.success) return { ok: true as const, kit: result.data };
  return { ok: false as const, issues: result.error.issues };
}

// ---- Batch CLI types (Appendix B) ----

export const BatchCaseSchema = z.object({
  id: z.string(),
  jd: z.string(),
  company_url: z.string(),
  days: z.number().int().positive(),
});
export type BatchCase = z.infer<typeof BatchCaseSchema>;

export const BatchErrorCodeSchema = z.enum([
  "COMPANY_UNREACHABLE",
  "NO_HIRING_INFO_FOUND",
  "LLM_INVALID_OUTPUT",
  "LLM_AUTH_ERROR",
  "LLM_RATE_LIMITED",
  "VALIDATION_FAILED",
  "UNKNOWN_ERROR",
]);

export interface BatchKitResult {
  id: string;
  status: "ok" | "failed";
  kit: Kit | null;
  error: { code: z.infer<typeof BatchErrorCodeSchema>; message: string } | null;
}

export interface BatchOutput {
  version: string;
  generated_at: string;
  kits: BatchKitResult[];
}
