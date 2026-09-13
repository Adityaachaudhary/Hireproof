import type { Question, Requirement, Flashcard, Kit } from "@/types/kit";
import type { RoleMeta } from "./extractRequirements";
import type { CompanyBriefResult } from "./companyBrief";
import type { DiscussionSnippet } from "./publicDiscussion";
import { generateForKind, detectHiringSignals } from "./generateQuestions";
import { generateCompanyBrief } from "./companyBrief";
import { buildSchedule } from "./schedule";
import { createIdGenerator } from "./idGenerator";
import { generateFlashcards } from "./generateFlashcards";
import type { CleanedPage } from "./fetchPage";

/**
 * State model (see types/kit.ts):
 *   "generated" -> safe to replace on a regeneration of its section
 *   "edited"    -> user modified it; must survive
 *   "manual"    -> user created it from scratch; must survive
 *
 * Regenerating a question category:
 *   1. Keep every edited/manual question, in ANY category (never touched).
 *   2. Within the TARGET category only, drop every "generated" question.
 *   3. Find which requirements the target category is responsible for
 *      (technical->technical kind, behavioural->behavioural kind,
 *      company-fit->domain kind + general fit, system-design->top
 *      technical) that are no longer covered by a surviving edited/manual
 *      question in that category, and generate fresh questions only for
 *      those — so a requirement the user already hand-covered doesn't
 *      get a redundant duplicate.
 *   4. Questions outside the target category are untouched, full stop.
 */
export async function regenerateQuestionCategory(params: {
  category: Question["category"];
  currentQuestions: Question[];
  requirements: Requirement[];
  roleMeta: RoleMeta;
  companyBrief: CompanyBriefResult;
  discussion: DiscussionSnippet[];
  hiringPagesText: string;
  nextGenerationBatch: number;
}): Promise<Question[]> {
  const {
    category,
    currentQuestions,
    requirements,
    roleMeta,
    companyBrief,
    discussion,
    hiringPagesText,
    nextGenerationBatch,
  } = params;

  const idGen = createIdGenerator();
  // Seed the id generator past every existing numeric id so new ids never collide.
  seedIdGeneratorPastExisting(idGen, currentQuestions);

  const outsideCategory = currentQuestions.filter((q) => q.category !== category);
  const insideCategoryKept = currentQuestions.filter(
    (q) => q.category === category && q.state !== "generated"
  );

  const alreadyCoveredIds = new Set(insideCategoryKept.flatMap((q) => q.requirement_ids));

  const signals = detectHiringSignals(discussion, hiringPagesText);
  const signalContext = signals.length
    ? `Known interview process signals for this company: ${signals.join("; ")}.`
    : "No specific interview process signals were found — write general but rigorous questions.";

  let freshQuestions: Question[] = [];

  if (category === "technical") {
    const targets = requirements.filter((r) => r.kind === "technical" && !alreadyCoveredIds.has(r.id));
    freshQuestions = await generateForKind(
      targets,
      "technical",
      `You write technical interview questions for a ${roleMeta.title} (${roleMeta.seniority}) role. ${signalContext}\nInclude a concise answer_outline. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      nextGenerationBatch,
      idGen
    );
  } else if (category === "behavioural") {
    const targets = requirements.filter((r) => r.kind === "behavioural" && !alreadyCoveredIds.has(r.id));
    freshQuestions = await generateForKind(
      targets,
      "behavioural",
      `You write behavioural interview questions for a ${roleMeta.title} (${roleMeta.seniority}) role. ${signalContext}\nUse a STAR-friendly framing. Include a concise answer_outline. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      nextGenerationBatch,
      idGen
    );
  } else if (category === "company-fit") {
    const targets = requirements.filter((r) => r.kind === "domain" && !alreadyCoveredIds.has(r.id));
    const domainQs = await generateForKind(
      targets,
      "company-fit",
      `You write questions probing domain/business knowledge and connect it to why the candidate wants to work at this company. Company context: ${companyBrief.what_they_do}. Include a concise answer_outline. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      nextGenerationBatch,
      idGen
    );
    // Regenerate the general (non-requirement-linked) fit questions too,
    // since they also live in this category and were dropped in step 2.
    const { callGroqJSON } = await import("./groqClient");
    const fitResult = await callGroqJSON<{ questions: { prompt: string; answer_outline: string; difficulty: 1 | 2 | 3 }[] }>({
      systemPrompt: `Write up to 2 short "why this company" interview questions grounded in the company context given. Respond ONLY with JSON: { "questions": [ { "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      userPrompt: `Company summary: ${companyBrief.summary}\nWhat they do: ${companyBrief.what_they_do}`,
    }).catch(() => ({ questions: [] }));
    const generalFitQs: Question[] = (fitResult.questions ?? []).map((q) => ({
      id: idGen.nextQuestionId(),
      requirement_ids: [],
      category: "company-fit",
      prompt: q.prompt,
      answer_outline: q.answer_outline,
      difficulty: [1, 2, 3].includes(q.difficulty) ? q.difficulty : 1,
      state: "generated",
      generation_batch: nextGenerationBatch,
    }));
    freshQuestions = [...domainQs, ...generalFitQs];
  } else if (category === "system-design") {
    const topTechnical = [...requirements]
      .filter((r) => r.kind === "technical")
      .sort((a, b) => (a.priority === "must" ? -1 : 1) - (b.priority === "must" ? -1 : 1))
      .slice(0, 2);
    freshQuestions = await generateForKind(
      topTechnical,
      "system-design",
      `This company runs a system-design interview round. Write a system-design question inspired by the stated requirement, for a ${roleMeta.seniority} ${roleMeta.title}. Include an answer_outline. Respond ONLY with JSON: { "questions": [ { "requirement_id": string, "prompt": string, "answer_outline": string, "difficulty": 1|2|3 } ] }`,
      nextGenerationBatch,
      idGen
    );
  }

  return [...outsideCategory, ...insideCategoryKept, ...freshQuestions];
}

/** Regenerates the company brief only — does not touch questions, flashcards, or schedule. */
export async function regenerateCompanyBrief(
  companyName: string,
  pages: CleanedPage[]
): Promise<CompanyBriefResult> {
  return generateCompanyBrief(companyName, pages);
}

/** Recomputes the schedule from the current (post-edit) question set. Pure, deterministic, no LLM. */
export function regenerateSchedule(questions: Question[], requirements: Requirement[], daysAvailable: number) {
  return buildSchedule(questions, requirements, daysAvailable);
}

/**
 * Rebuilds flashcards from the current question set, preserving any
 * flashcard the user edited or added by hand. Since flashcards are
 * derived (see generateFlashcards.ts), "regenerating" them means
 * recomputing the derived set and re-merging in the kept manual/edited ones.
 */
export function regenerateFlashcards(
  currentFlashcards: Flashcard[],
  questions: Question[],
  requirements: Requirement[],
  nextGenerationBatch: number
): Flashcard[] {
  const kept = currentFlashcards.filter((f) => f.state !== "generated");
  const keptRequirementIds = new Set(kept.flatMap((f) => f.requirement_ids));

  const idGen = createIdGenerator();
  seedFlashcardIdGeneratorPastExisting(idGen, currentFlashcards);

  const remainingRequirements = requirements.filter((r) => !keptRequirementIds.has(r.id));
  const fresh = generateFlashcards(questions, remainingRequirements, nextGenerationBatch, idGen);

  return [...kept, ...fresh];
}

function seedIdGeneratorPastExisting(idGen: ReturnType<typeof createIdGenerator>, questions: Question[]) {
  const maxExisting = questions.reduce((max, q) => {
    const num = parseInt(q.id.replace(/^q/, ""), 10);
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 0);
  for (let i = 0; i < maxExisting; i++) idGen.nextQuestionId();
}

function seedFlashcardIdGeneratorPastExisting(idGen: ReturnType<typeof createIdGenerator>, flashcards: Flashcard[]) {
  const maxExisting = flashcards.reduce((max, f) => {
    const num = parseInt(f.id.replace(/^f/, ""), 10);
    return Number.isFinite(num) ? Math.max(max, num) : max;
  }, 0);
  for (let i = 0; i < maxExisting; i++) idGen.nextFlashcardId();
}

export type { Kit };
