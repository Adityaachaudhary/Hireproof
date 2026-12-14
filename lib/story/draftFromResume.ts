import { callGroqJSON } from "@/lib/pipeline/groqClient";
import { verifyEvidence } from "@/lib/gap/evidence";
import { COMPETENCIES, MAX_FIELD_CHARS, MAX_TITLE_CHARS, type Competency, type StoryDraft } from "@/types/story";

/**
 * "Draft stories from my resume": one LLM call, then code-side checks.
 * A draft survives only if its source_quote really appears in the resume,
 * so every draft is anchored to something the candidate actually did.
 */

export const MAX_DRAFTS = 5;
const MAX_RESUME_CHARS = 20000;
const MAX_QUOTE_CHARS = 300;

/** Raw, untrusted model output. */
export interface RawDrafts {
  stories?: unknown;
}

export type DraftGenerator = (resumeText: string) => Promise<RawDrafts>;

const SYSTEM_PROMPT = `You help a job candidate turn their resume into behavioural interview stories in STAR format (Situation, Task, Action, Result).

Pick up to ${MAX_DRAFTS} distinct achievements from the resume that would make strong stories (leading, fixing a hard problem, handling conflict or pressure, improving something measurable, learning fast).

For each story return:
- "title": a short name for the story, at most 8 words.
- "situation": 1-2 sentences of context, written in first person.
- "task": 1 sentence on what the candidate was responsible for.
- "action": 2-4 sentences on what the candidate personally did.
- "result": the outcome, using ONLY facts and numbers written in the resume. If the resume states no outcome, return "" — never invent numbers, percentages or outcomes.
- "competencies": 1-3 values from this list only: ${COMPETENCIES.join(", ")}.
- "source_quote": the resume line this story is based on, copied EXACTLY, character for character (at most 200 characters).

Do not invent employers, projects, people or facts that are not in the resume. Write naturally, as the candidate would speak.

Respond ONLY with JSON: { "stories": [ { "title": string, "situation": string, "task": string, "action": string, "result": string, "competencies": string[], "source_quote": string } ] }`;

export const generateDraftsWithAI: DraftGenerator = async (resumeText) =>
  callGroqJSON<RawDrafts>({
    systemPrompt: SYSTEM_PROMPT,
    userPrompt: `Resume:\n"""\n${resumeText.slice(0, MAX_RESUME_CHARS)}\n"""`,
    temperature: 0.3,
  });

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.replace(/[ \t]+/g, " ").trim().slice(0, max) : "";
}

/** Validates raw model output against the resume. Unverifiable drafts are dropped. */
export function validateDrafts(raw: RawDrafts, resumeText: string): StoryDraft[] {
  if (!Array.isArray(raw.stories)) return [];
  const out: StoryDraft[] = [];
  const seenQuotes = new Set<string>();

  for (const item of raw.stories) {
    if (!item || typeof item !== "object") continue;
    const r = item as Record<string, unknown>;
    const title = str(r.title, MAX_TITLE_CHARS);
    const action = str(r.action, MAX_FIELD_CHARS);
    const quote = str(r.source_quote, MAX_QUOTE_CHARS);
    if (!title || !action || !quote) continue;
    if (!verifyEvidence(quote, resumeText)) continue;
    const key = quote.toLowerCase();
    if (seenQuotes.has(key)) continue;
    seenQuotes.add(key);

    const competencies = Array.isArray(r.competencies)
      ? [...new Set(r.competencies.filter((c): c is Competency => (COMPETENCIES as readonly unknown[]).includes(c)))]
      : [];

    out.push({
      title,
      situation: str(r.situation, MAX_FIELD_CHARS),
      task: str(r.task, MAX_FIELD_CHARS),
      action,
      result: str(r.result, MAX_FIELD_CHARS),
      competencies,
      source_quote: quote,
    });
    if (out.length >= MAX_DRAFTS) break;
  }
  return out;
}

export async function draftStoriesFromResume(
  resumeText: string,
  generate: DraftGenerator = generateDraftsWithAI
): Promise<StoryDraft[]> {
  return validateDrafts(await generate(resumeText), resumeText);
}
