import { callGroqJSON } from "@/lib/pipeline/groqClient";
import type { Requirement } from "@/types/kit";
import type { RequirementFit } from "@/types/gap";

/** Raw, untrusted shape the model is asked to return. Validated in analyzeFit. */
export interface AiAssessment {
  items: { id: string; match: string; evidence: string; tip: string }[];
  talking_points: string[];
}

export interface AiAssessInput {
  /** Requirements the rules couldn't decide — the model assesses only these. */
  pending: Requirement[];
  /** Already decided by rules — context for talking points only. */
  decided: { requirement: Requirement; fit: RequirementFit }[];
  resumeText: string;
  roleTitle: string;
  company: string;
}

export type AiAssessor = (input: AiAssessInput) => Promise<AiAssessment>;

const MAX_RESUME_CHARS = 20000;

const SYSTEM_PROMPT = `You compare a candidate's resume against job requirements for an interview-prep tool.

For EACH requirement in "Requirements to assess", decide how well the resume supports it:
- "strong": the resume clearly demonstrates it with concrete experience (a role, project or achievement).
- "partial": related or adjacent experience, only briefly mentioned, or less depth/years than asked.
- "missing": nothing in the resume supports it.

Rules:
- Judge ONLY from the resume text. Never assume skills that aren't written there.
- "evidence" must be copied EXACTLY, character for character, from the resume (one sentence or line, at most 200 characters). Use "" when match is "missing". Never paraphrase evidence.
- "tip" is one short, practical sentence telling the candidate how to address this requirement in the interview.
- Assess only the requirement ids you are given, each exactly once.
- Also return 3 to 5 "talking_points": short sentences on how this candidate should pitch their fit for this role overall (strongest angles first, then how to handle the biggest gap).

Respond ONLY with JSON:
{ "items": [ { "id": string, "match": "strong"|"partial"|"missing", "evidence": string, "tip": string } ], "talking_points": string[] }`;

function describe(r: Requirement): string {
  return `- ${r.id} [${r.priority === "must" ? "must-have" : "nice-to-have"}, ${r.kind}]: ${r.text}`;
}

export const assessWithAI: AiAssessor = async (input) => {
  const decidedContext =
    input.decided.length > 0
      ? input.decided.map((d) => `- ${d.requirement.id}: ${d.requirement.text} → already assessed as ${d.fit.match}`).join("\n")
      : "(none)";

  const userPrompt = `Role: ${input.roleTitle} at ${input.company}

Requirements to assess:
${input.pending.map(describe).join("\n")}

Already assessed (context for talking points only — do not include these in "items"):
${decidedContext}

Resume:
"""
${input.resumeText.slice(0, MAX_RESUME_CHARS)}
"""`;

  const raw = await callGroqJSON<Partial<AiAssessment>>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt,
    temperature: 0.1,
  });

  return {
    items: Array.isArray(raw.items) ? raw.items : [],
    talking_points: Array.isArray(raw.talking_points) ? raw.talking_points : [],
  };
};
