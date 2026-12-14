import type { Requirement } from "@/types/kit";
import type { GapAnalysis, RequirementFit } from "@/types/gap";
import { matchRequirementByRules, prepareResume } from "./ruleMatcher";
import { assessWithAI, type AiAssessment, type AiAssessor } from "./aiMatcher";
import { verifyEvidence } from "./evidence";
import { computeFitScore, fingerprintRequirements } from "./score";

/**
 * Hybrid resume-to-job gap analysis (docs/features/resume-gap-analysis.md):
 *   1. rules decide confident technical matches,
 *   2. one LLM call assesses everything else,
 *   3. the LLM's output is validated in code before it is trusted.
 * If the LLM step fails, the analysis still completes from rule fallbacks.
 */

export interface AnalyzeFitInput {
  requirements: Requirement[];
  resumeText: string;
  resumeId: string;
  resumeLabel: string;
  roleTitle: string;
  company: string;
  now?: Date;
  /** Injectable for tests. Defaults to the Groq-backed assessor. */
  assessor?: AiAssessor;
}

const VALID_AI_MATCH = new Set(["strong", "partial", "missing"]);
const MAX_NOTE_CHARS = 300;
const MAX_TALKING_POINTS = 5;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * Turns untrusted model output into RequirementFit items for `pending`.
 * - ids the model invented are ignored; ids it skipped use the fallback
 * - evidence must appear verbatim in the resume, else it is dropped and a
 *   "strong" claim is downgraded to "partial"
 */
export function mergeAiAssessment(
  pending: Requirement[],
  fallbacks: Map<string, RequirementFit>,
  ai: AiAssessment,
  resumeText: string
): RequirementFit[] {
  const byId = new Map<string, AiAssessment["items"][number]>();
  for (const item of ai.items) {
    if (item && typeof item.id === "string" && !byId.has(item.id)) byId.set(item.id, item);
  }

  return pending.map((req) => {
    const item = byId.get(req.id);
    const fallback = fallbacks.get(req.id)!;
    if (!item || !VALID_AI_MATCH.has(item.match)) return fallback;

    let match = item.match as RequirementFit["match"];
    const quote = cleanText(item.evidence, 400);
    const evidence = match !== "missing" && quote && verifyEvidence(quote, resumeText) ? quote : null;
    if (match === "strong" && !evidence) match = "partial";

    const note =
      cleanText(item.tip, MAX_NOTE_CHARS) ||
      (match === "missing"
        ? "Not found in your resume — prepare how you'd address this."
        : "Prepare a concrete example for this.");

    return { requirement_id: req.id, match, evidence, note, source: "ai" };
  });
}

export async function analyzeFit(input: AnalyzeFitInput): Promise<GapAnalysis> {
  const { requirements, resumeText } = input;
  const assessor = input.assessor ?? assessWithAI;
  const resume = prepareResume(resumeText, input.now);

  const decided = new Map<string, RequirementFit>();
  const fallbacks = new Map<string, RequirementFit>();
  const pending: Requirement[] = [];

  for (const req of requirements) {
    const outcome = matchRequirementByRules(req, resume);
    fallbacks.set(req.id, outcome.fallback);
    if (outcome.decided) decided.set(req.id, outcome.decided);
    else pending.push(req);
  }

  let aiItems: RequirementFit[] = [];
  let talkingPoints: string[] = [];
  let aiUsed = false;
  let aiError: string | null = null;

  if (pending.length > 0) {
    try {
      const ai = await assessor({
        pending,
        decided: requirements
          .filter((r) => decided.has(r.id))
          .map((r) => ({ requirement: r, fit: decided.get(r.id)! })),
        resumeText,
        roleTitle: input.roleTitle,
        company: input.company,
      });
      aiItems = mergeAiAssessment(pending, fallbacks, ai, resumeText);
      talkingPoints = ai.talking_points
        .map((t) => cleanText(t, MAX_NOTE_CHARS))
        .filter(Boolean)
        .slice(0, MAX_TALKING_POINTS);
      aiUsed = true;
    } catch {
      aiItems = pending.map((r) => fallbacks.get(r.id)!);
      aiError = "The AI part of the analysis was unavailable (rate limit or service error). Rule-based results are shown — re-run later for the rest.";
    }
  }

  const aiById = new Map(aiItems.map((i) => [i.requirement_id, i]));
  const items = requirements.map((r) => decided.get(r.id) ?? aiById.get(r.id) ?? fallbacks.get(r.id)!);

  return {
    version: 1,
    resume_id: input.resumeId,
    resume_label: input.resumeLabel,
    analyzed_at: (input.now ?? new Date()).toISOString(),
    requirements_fingerprint: fingerprintRequirements(requirements),
    fit_score: computeFitScore(items, requirements),
    items,
    talking_points: talkingPoints,
    ai_used: aiUsed,
    ai_error: aiError,
  };
}
