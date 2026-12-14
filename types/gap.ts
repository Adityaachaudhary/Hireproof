import { z } from "zod";

/**
 * Resume-to-job gap analysis (docs/features/resume-gap-analysis.md).
 * Stored in kits.gap_analysis — deliberately NOT part of Appendix A's kit_data.
 */

export const FitMatchSchema = z.enum(["strong", "partial", "missing", "unassessed"]);
export type FitMatch = z.infer<typeof FitMatchSchema>;

/** Who decided this item: the deterministic rules or the LLM. */
export const FitSourceSchema = z.enum(["rules", "ai"]);
export type FitSource = z.infer<typeof FitSourceSchema>;

export const RequirementFitSchema = z.object({
  requirement_id: z.string().min(1),
  match: FitMatchSchema,
  /** Verbatim text from the resume backing the match, or null. */
  evidence: z.string().nullable(),
  /** One short, actionable sentence for the candidate. */
  note: z.string(),
  source: FitSourceSchema,
});
export type RequirementFit = z.infer<typeof RequirementFitSchema>;

export const GapAnalysisSchema = z.object({
  version: z.literal(1),
  resume_id: z.string(),
  resume_label: z.string(),
  analyzed_at: z.string(),
  /** Hash of the requirements analysed — lets the UI detect a stale analysis. */
  requirements_fingerprint: z.string(),
  /** 0–100, or null when nothing could be assessed. */
  fit_score: z.number().min(0).max(100).nullable(),
  items: z.array(RequirementFitSchema),
  talking_points: z.array(z.string()),
  /** True when the LLM step ran successfully. */
  ai_used: z.boolean(),
  /** Set when the LLM step failed and the result is rules-only. */
  ai_error: z.string().nullable(),
});
export type GapAnalysis = z.infer<typeof GapAnalysisSchema>;

export function safeParseGapAnalysis(candidate: unknown): GapAnalysis | null {
  const result = GapAnalysisSchema.safeParse(candidate);
  return result.success ? result.data : null;
}

/** Resume list item returned to the client (never includes the full text). */
export interface ResumeSummary {
  id: string;
  label: string;
  file_name: string | null;
  created_at: string;
  chars: number;
}
