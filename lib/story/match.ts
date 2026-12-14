import type { Kit, Question } from "@/types/kit";
import { COMPETENCIES, storyText, type Competency, type Story } from "@/types/story";
import { detectCompetencies } from "@/lib/story/competencies";

/**
 * Rules-only matching of a user's stories to a kit's behavioural and
 * company-fit questions (docs/features/story-bank.md). Pure: runs in the
 * browser, no network, no LLM.
 */

const TAG_WEIGHT = 3;
const DETECTED_WEIGHT = 2;
const WORD_WEIGHT = 0.5;
const MAX_WORD_SCORE = 2;
const MIN_SHARED_WORDS = 4;
const SUGGESTIONS_PER_QUESTION = 2;

export const STORY_QUESTION_CATEGORIES = ["behavioural", "company-fit"] as const;

export interface StorySuggestion {
  story_id: string;
  score: number;
  shared_competencies: Competency[];
  shared_words: string[];
}

export interface QuestionStoryMatch {
  question_id: string;
  competencies: Competency[];
  suggestions: StorySuggestion[];
}

export interface KitStoryMatch {
  questions: QuestionStoryMatch[];
  /** Themes the kit asks about that no story covers, most-asked first. */
  gaps: Competency[];
  /** Themes the kit asks about that at least one story covers. */
  covered: Competency[];
  /** How many questions got at least one suggestion. */
  answered: number;
}

const STOPWORDS = new Set(
  (
    "about above after again against also because been before being below between both could did does doing during each " +
    "from further have having here into itself just more most other over same should some such than that their them then " +
    "there these they this those through under until very were what when where which while will with would your yours " +
    "tell time describe example give share walk explain situation task action result team work worked working role " +
    "company experience made make how why who you we our was had has the and for are but not all any can her his its one " +
    "out own she too use way"
  ).split(/\s+/)
);

/** Distinct content words (4+ letters, not stopwords), crudely stemmed. */
export function contentWords(text: string): Set<string> {
  const words = new Set<string>();
  for (const raw of text.toLowerCase().match(/[a-z][a-z-]{3,}/g) ?? []) {
    const w = raw.replace(/-/g, "");
    if (STOPWORDS.has(w)) continue;
    words.add(w.replace(/(ings?|ed|es|s)$/, "") || w);
  }
  return words;
}

/** The text a question is about: its prompt plus the requirements it covers. */
export function questionText(q: Question, kit: Kit): string {
  const reqs = kit.role.requirements.filter((r) => q.requirement_ids.includes(r.id)).map((r) => r.text);
  return [q.prompt, ...reqs].join("\n");
}

interface PreparedStory {
  id: string;
  tags: Set<Competency>;
  detected: Set<Competency>;
  words: Set<string>;
}

function prepareStory(s: Story): PreparedStory {
  const text = storyText(s);
  return {
    id: s.id,
    tags: new Set(s.competencies),
    detected: new Set(detectCompetencies(text)),
    words: contentWords(text),
  };
}

export function scoreStory(
  questionCompetencies: Competency[],
  questionWords: Set<string>,
  story: PreparedStory
): StorySuggestion | null {
  const shared: Competency[] = [];
  let score = 0;
  for (const c of questionCompetencies) {
    if (story.tags.has(c)) {
      score += TAG_WEIGHT;
      shared.push(c);
    } else if (story.detected.has(c)) {
      score += DETECTED_WEIGHT;
      shared.push(c);
    }
  }
  const sharedWords = [...questionWords].filter((w) => story.words.has(w));
  score += Math.min(MAX_WORD_SCORE, sharedWords.length * WORD_WEIGHT);

  if (shared.length === 0 && sharedWords.length < MIN_SHARED_WORDS) return null;
  return { story_id: story.id, score, shared_competencies: shared, shared_words: sharedWords.slice(0, 5) };
}

export function matchStoriesToKit(kit: Kit, stories: Story[]): KitStoryMatch {
  const prepared = stories.map(prepareStory);
  const demand = new Map<Competency, number>();
  const bump = (c: Competency) => demand.set(c, (demand.get(c) ?? 0) + 1);

  const questions: QuestionStoryMatch[] = kit.questions
    .filter((q) => (STORY_QUESTION_CATEGORIES as readonly string[]).includes(q.category))
    .map((q) => {
      const text = questionText(q, kit);
      const competencies = detectCompetencies(text);
      competencies.forEach(bump);
      const words = contentWords(text);
      const suggestions = prepared
        .map((s) => scoreStory(competencies, words, s))
        .filter((s): s is StorySuggestion => s !== null)
        .sort((a, b) => b.score - a.score || a.story_id.localeCompare(b.story_id))
        .slice(0, SUGGESTIONS_PER_QUESTION);
      return { question_id: q.id, competencies, suggestions };
    });

  // Behavioural requirements count too, even if no question was generated for them.
  for (const r of kit.role.requirements) {
    if (r.kind === "behavioural") detectCompetencies(r.text).forEach(bump);
  }

  const coveredSet = new Set<Competency>();
  for (const s of prepared) {
    s.tags.forEach((c) => coveredSet.add(c));
    s.detected.forEach((c) => coveredSet.add(c));
  }

  const asked = COMPETENCIES.filter((c) => demand.has(c)).sort((a, b) => (demand.get(b) ?? 0) - (demand.get(a) ?? 0));

  return {
    questions,
    gaps: asked.filter((c) => !coveredSet.has(c)),
    covered: asked.filter((c) => coveredSet.has(c)),
    answered: questions.filter((q) => q.suggestions.length > 0).length,
  };
}
