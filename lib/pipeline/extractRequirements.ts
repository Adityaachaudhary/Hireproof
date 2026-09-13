import { callGroqJSON } from "./groqClient";
import { PipelineError } from "./errors";
import type { Requirement } from "@/types/kit";

const SYSTEM_PROMPT = `You extract job requirements from a job description for an interview-prep tool.

Rules:
- Only extract requirements that are ACTUALLY STATED in the text. Do not invent, infer, or pad with generic requirements that "most jobs like this" would have.
- If the job description is thin (a stub, a couple of lines, vague), extract only what's genuinely there — return fewer items rather than fabricating ones. A short input producing 2-3 requirements is correct behavior, not a failure.
- Classify each requirement's "kind": "technical" (skills/tools/experience), "behavioural" (soft skills, collaboration, mentoring, leadership), or "domain" (industry/business-domain knowledge).
- Classify "priority": "must" if the posting states it as required/essential (e.g. "required", "must have", "X+ years of Y"), "nice" if it's phrased as a bonus (e.g. "nice to have", "bonus points for", "preferred but not required"). A "required" line and a "bonus" line are never the same priority.
- Respond ONLY with JSON: { "requirements": [ { "text": string, "kind": "technical"|"behavioural"|"domain", "priority": "must"|"nice" } ] }`;

interface RawExtraction {
  requirements: { text: string; kind: string; priority: string }[];
}

export interface RoleMeta {
  title: string;
  seniority: string;
  responsibilities: string[];
  location: string;
}

/**
 * Extracts requirements (and light role metadata) from a pasted JD.
 * Stable ids (r1, r2, ...) are assigned here in code, not by the model —
 * this is what lets `question.requirement_ids` and the coverage check
 * stay reliable regardless of how the model orders its output.
 */
export async function extractRequirements(
  jd: string
): Promise<{ requirements: Requirement[]; roleMeta: RoleMeta }> {
  const trimmed = jd.trim();
  if (trimmed.length === 0) {
    throw new PipelineError("VALIDATION_FAILED", "Job description is empty");
  }

  const [reqResult, metaResult] = await Promise.all([
    callGroqJSON<RawExtraction>({
      systemPrompt: SYSTEM_PROMPT,
      userPrompt: `Job description:\n"""\n${trimmed}\n"""`,
    }),
    callGroqJSON<RoleMeta>({
      systemPrompt: `Extract the role title, seniority level, location, and a short list of stated responsibilities from this job description. If the description doesn't specify seniority, make your best label from context (e.g. "Mid-level") rather than leaving it blank. If location isn't stated, use "Not specified". Do not invent responsibilities that aren't stated. Respond ONLY with JSON: { "title": string, "seniority": string, "location": string, "responsibilities": string[] }`,
      userPrompt: `Job description:\n"""\n${trimmed}\n"""`,
    }),
  ]);

  const requirements: Requirement[] = (reqResult.requirements ?? []).map((r, idx) => ({
    id: `r${idx + 1}`,
    text: r.text,
    kind: (["technical", "behavioural", "domain"].includes(r.kind) ? r.kind : "technical") as Requirement["kind"],
    priority: (["must", "nice"].includes(r.priority) ? r.priority : "nice") as Requirement["priority"],
    state: "generated",
    generation_batch: 0,
  }));

  return {
    requirements,
    roleMeta: {
      title: metaResult.title || "Unspecified role",
      seniority: metaResult.seniority || "Unspecified",
      responsibilities: metaResult.responsibilities ?? [],
      location: metaResult.location || "Not specified",
    },
  };
}
