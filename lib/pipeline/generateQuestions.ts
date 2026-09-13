import { callGroqJSON } from "./groqClient";
import type { Question, Requirement } from "@/types/kit";
import type { RoleMeta } from "./extractRequirements";
import type { CompanyBriefResult } from "./companyBrief";
import type { DiscussionSnippet } from "./publicDiscussion";
import type { IdGenerator } from "./idGenerator";

const SYSTEM_DESIGN_SIGNALS = ["system design", "architecture round", "design round", "whiteboard"];
const TAKE_HOME_SIGNALS = ["take-home", "take home", "assignment round"];

export function detectHiringSignals(discussion: DiscussionSnippet[], pageText: string): string[] {
  const haystack = (pageText + " " + discussion.map((d) => d.snippet).join(" ")).toLowerCase();
  const found: string[] = [];
  if (SYSTEM_DESIGN_SIGNALS.some((s) => haystack.includes(s))) found.push("system-design round reported");
  if (TAKE_HOME_SIGNALS.some((s) => haystack.includes(s))) found.push("take-home assignment reported");
  if (haystack.includes("panel")) found.push("panel interview reported");
  if (haystack.includes("behavioral") || haystack.includes("behavioural")) found.push("behavioural round reported");
  return found;
}

interface RawQuestion {
  requirement_id: string;
  prompt: string;
  answer_outline: string;
  difficulty: 1 | 2 | 3;
}

/**
 * Exported so single-category regeneration (lib/pipeline/regenerate.ts)
 * can reuse the exact same call shape used during initial generation,
 * rather than a parallel implementation with its own prompt logic.
 */
export async function generateForKind(
  requirements: Requirement[],
  category: Question["category"],
  systemPrompt: string,
  generationBatch: number,
  idGen: IdGenerator
): Promise<Question[]> {
  if (requirements.length === 0) return [];

  const userPrompt = `Requirements:\n${requirements
    .map((r) => `- id: ${r.id} | priority: ${r.priority} | "${r.text}"`)
    .join("\n")}\n\nFor EACH requirement id above, write exactly one interview question.`;

  const result = await callGroqJSON<{ questions: RawQuestion[] }>({
    systemPrompt,
    userPrompt,
  });

  return (result.questions ?? [])
    .filter((q) => requirements.some((r) => r.id === q.requirement_id))
    .map((q) => ({
      id: idGen.nextQuestionId(),
      requirement_ids: [q.requirement_id],
      category,
      prompt: q.prompt,
      answer_outline: q.answer_outline,
      difficulty: [1, 2, 3].includes(q.difficulty) ? q.difficulty : 2,
      state: "generated" as const,
      generation_batch: generationBatch,
    }));
}

export interface GenerateQuestionsParams {
  requirements: Requirement[];
  roleMeta: RoleMeta;
  companyBrief: CompanyBriefResult;
  discussion: DiscussionSnippet[];
  hiringPagesText: string;
  generationBatch: number;
  idGen: IdGenerator;
}

/**
 * Generates the full question set for a batch. Each requirement "kind"
 * gets its own call with its own system prompt — a 5-years-React
 * requirement and a mentoring-juniors requirement never share a call,
 * because a good technical probe and a good behavioural probe need
 * genuinely different instructions, not just a different label on
 * the same generic prompt.
 */
export async function generateQuestions(params: GenerateQuestionsParams): Promise<Question[]> {
  const { requirements, roleMeta, companyBrief, discussion, hiringPagesText, generationBatch, idGen } = params;

  const signals = detectHiringSignals(discussion, hiringPagesText);
  const signalContext = signals.length
    ? `Known interview process signals for this company: ${signals.join("; ")}. Tailor question style accordingly (e.g. if a system-design round is reported, technical questions can assume the candidate expects one).`
    : "No specific interview process signals were found — write general but rigorous questions.";

  const technical = requirements.filter((r) => r.kind === "technical");
  const behavioural = requirements.filter((r) => r.kind === "behavioural");
  const domain = requirements.filter((r) => r.kind === "domain");

  const [technicalQs, behaviouralQs, domainQs] = await Promise.all([
    generateForKind(
      technical,
      "technical",
      `You write technical interview questions for a ${roleMeta.title} (${roleMeta.seniority}) role. ${signalContext}\nEach question should probe real depth on the stated requirement — not a trivia recall question. Include a concise answer_outline (bullet-style, 2-4 points an interviewer would listen for). Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      generationBatch,
      idGen
    ),
    generateForKind(
      behavioural,
      "behavioural",
      `You write behavioural interview questions for a ${roleMeta.title} (${roleMeta.seniority}) role. ${signalContext}\nUse a STAR-friendly framing ("Tell me about a time..."). Include a concise answer_outline describing what a strong answer covers (situation/action/impact), not a scripted answer. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      generationBatch,
      idGen
    ),
    generateForKind(
      domain,
      "company-fit",
      `You write questions that probe domain/business knowledge relevant to this role and connect it to why the candidate wants to work at this specific company. ${signalContext}\nCompany context: ${companyBrief.what_they_do}\nInclude a concise answer_outline. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      generationBatch,
      idGen
    ),
  ]);

  // Optional system-design round: only when the process signal was actually
  // found, and only for the highest-priority technical requirements — we
  // don't want to invent a round the company never mentioned.
  let systemDesignQs: Question[] = [];
  if (signals.some((s) => s.includes("system-design")) && technical.length > 0) {
    const topTechnical = [...technical]
      .sort((a, b) => (a.priority === "must" ? -1 : 1) - (b.priority === "must" ? -1 : 1))
      .slice(0, 2);
    systemDesignQs = await generateForKind(
      topTechnical,
      "system-design",
      `This company is known to run a system-design interview round. Write a system-design question inspired by the stated requirement, appropriate for a ${roleMeta.seniority} ${roleMeta.title}. Include an answer_outline covering the key components/trade-offs a strong answer would raise. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      generationBatch,
      idGen
    );
  }

  // General company-fit questions not tied to a specific requirement —
  // only generated when we actually have real company content to ground them in.
  let generalFitQs: Question[] = [];
  if (companyBrief.sources.length > 0) {
    const fitResult = await callGroqJSON<{ questions: { prompt: string; answer_outline: string; difficulty: 1 | 2 | 3 }[] }>({
      systemPrompt: `Write up to 2 short "why this company" / culture-fit interview questions grounded in the company context given. Respond ONLY with JSON: { "questions": [ { "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      userPrompt: `Company summary: ${companyBrief.summary}\nWhat they do: ${companyBrief.what_they_do}`,
    }).catch(() => ({ questions: [] }));

    generalFitQs = (fitResult.questions ?? []).map((q) => ({
      id: idGen.nextQuestionId(),
      requirement_ids: [],
      category: "company-fit" as const,
      prompt: q.prompt,
      answer_outline: q.answer_outline,
      difficulty: [1, 2, 3].includes(q.difficulty) ? q.difficulty : 1,
      state: "generated" as const,
      generation_batch: generationBatch,
    }));
  }

  return [...technicalQs, ...behaviouralQs, ...domainQs, ...systemDesignQs, ...generalFitQs];
}
