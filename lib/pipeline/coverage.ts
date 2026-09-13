import type { Question, Requirement } from "@/types/kit";

export interface CoverageResult {
  /** All requirement ids (must + nice) with zero questions referencing them. */
  uncoveredIds: string[];
  /** Subset of uncoveredIds that are must-have — these are the ones that force another pass. */
  uncoveredMustIds: string[];
}

/**
 * Compares generated questions against extracted requirements to find
 * gaps. This is explicitly called out in the brief as code's job, not
 * the model's — "likewise your code's decision to make, not the model's" —
 * so there is no LLM call anywhere in this file.
 */
export function checkCoverage(requirements: Requirement[], questions: Question[]): CoverageResult {
  const covered = new Set<string>();
  for (const q of questions) {
    for (const rid of q.requirement_ids) covered.add(rid);
  }

  const uncoveredIds = requirements.filter((r) => !covered.has(r.id)).map((r) => r.id);
  const uncoveredMustIds = requirements
    .filter((r) => r.priority === "must" && !covered.has(r.id))
    .map((r) => r.id);

  return { uncoveredIds, uncoveredMustIds };
}
