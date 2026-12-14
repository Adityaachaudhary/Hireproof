import { z } from "zod";

/**
 * Story bank (docs/features/story-bank.md). Stories belong to a user,
 * not a kit, and are matched to every kit's behavioural questions.
 */

export const COMPETENCIES = [
  "leadership",
  "ownership",
  "conflict",
  "failure",
  "collaboration",
  "ambiguity",
  "influence",
  "impact",
  "deadline",
  "customer",
  "growth",
  "technical",
] as const;

export type Competency = (typeof COMPETENCIES)[number];

export const CompetencySchema = z.enum(COMPETENCIES);

export const COMPETENCY_LABEL: Record<Competency, string> = {
  leadership: "Leadership",
  ownership: "Ownership",
  conflict: "Conflict",
  failure: "Failure & learning",
  collaboration: "Teamwork",
  ambiguity: "Ambiguity",
  influence: "Influence",
  impact: "Impact",
  deadline: "Pressure & priorities",
  customer: "Customer focus",
  growth: "Learning fast",
  technical: "Hard problem",
};

export const MAX_STORIES_PER_USER = 30;
export const MAX_FIELD_CHARS = 2000;
export const MAX_TITLE_CHARS = 120;

const field = z.string().max(MAX_FIELD_CHARS).transform((s) => s.trim());

/** What the browser may send to create or update a story. */
export const StoryInputSchema = z.object({
  title: z.string().transform((s) => s.replace(/\s+/g, " ").trim()).pipe(z.string().min(1, "Give the story a title.").max(MAX_TITLE_CHARS)),
  situation: field.default(""),
  task: field.default(""),
  action: field.default(""),
  result: field.default(""),
  competencies: z.array(CompetencySchema).max(COMPETENCIES.length).default([]).transform((c) => [...new Set(c)]),
  source: z.enum(["manual", "resume_draft"]).default("manual"),
});
export type StoryInput = z.infer<typeof StoryInputSchema>;

export interface Story extends StoryInput {
  id: string;
  created_at: string;
  updated_at: string;
}

/** An AI draft from a resume: not saved until the user accepts it. */
export interface StoryDraft {
  title: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  competencies: Competency[];
  /** Verbatim resume line the story is based on (verified in code). */
  source_quote: string;
}

/** The story text used for matching. */
export function storyText(s: Pick<StoryInput, "title" | "situation" | "task" | "action" | "result">): string {
  return [s.title, s.situation, s.task, s.action, s.result].join("\n");
}

/** Reads a ?theme= search param into a competency, or null. */
export function themeFromParam(value: string | string[] | undefined): Competency | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v && (COMPETENCIES as readonly string[]).includes(v) ? (v as Competency) : null;
}
