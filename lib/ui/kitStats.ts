import type { Kit } from "@/types/kit";

/** Display-only summary numbers for a kit. Pure; never mutates the kit. */
export interface KitStats {
  questions: number;
  flashcards: number;
  requirements: number;
  /** % of requirements that have at least one question (0–100). */
  coveragePct: number;
  /** % of flashcards rated at least once in practice (0–100). */
  reviewedPct: number;
  reviewed: number;
  /** Average of coverage + reviewed — a single "how ready am I" number. */
  readinessPct: number;
}

export function computeKitStats(kit: Kit): KitStats {
  const requirements = kit.role.requirements.length;
  const uncovered = new Set(kit.coverage.uncovered_requirement_ids).size;
  const coveragePct = requirements === 0 ? 100 : Math.round(((requirements - uncovered) / requirements) * 100);

  const flashcards = kit.flashcards.length;
  const reviewed = kit.flashcards.filter((f) => f.confidence !== null).length;
  const reviewedPct = flashcards === 0 ? 0 : Math.round((reviewed / flashcards) * 100);

  return {
    questions: kit.questions.length,
    flashcards,
    requirements,
    coveragePct: Math.max(0, Math.min(100, coveragePct)),
    reviewedPct,
    reviewed,
    readinessPct: Math.round((coveragePct + reviewedPct) / 2),
  };
}
