import { COMPETENCIES, type Competency } from "@/types/story";

/**
 * Keyword dictionary for the 12 story-bank competencies. Used on both
 * sides of the match: interview questions ("Tell me about a time you
 * disagreed with your manager" → conflict) and story text.
 *
 * Patterns match at a word start, so "lead" also catches "leading", and
 * "collaborat" catches "collaborate", "collaboration", "collaborative".
 */
const KEYWORDS: Record<Competency, string[]> = {
  leadership: [
    "lead", "led ", "leader", "mentor", "coach", "managed a team", "manage a team", "team lead",
    "tech lead", "delegat", "guided", "onboarded", "hired", "grew the team", "vision",
  ],
  ownership: [
    "ownership", "owned", "take initiative", "took initiative", "initiative", "proactive", "end-to-end",
    "end to end", "accountab", "responsibility", "stepped up", "step up", "without being asked", "self-starter",
  ],
  conflict: [
    "conflict", "disagree", "disagreement", "push back", "pushed back", "pushback", "tension", "difficult colleague",
    "difficult coworker", "difficult stakeholder", "difficult person", "argument", "dispute", "clash", "friction",
  ],
  failure: [
    "fail", "mistake", "went wrong", "setback", "regret", "lesson", "learned from", "learnt from",
    "post-mortem", "postmortem", "do differently", "missed",
  ],
  collaboration: [
    "teamwork", "collaborat", "cross-functional", "cross functional", "worked with", "work with",
    "partnered", "partner", "together with", "peers", "other teams", "team player",
  ],
  ambiguity: [
    "ambigu", "uncertain", "unclear", "incomplete information", "undefined", "changing requirements",
    "open-ended", "open ended", "without clear", "no clear", "unknowns",
  ],
  influence: [
    "influence", "persuad", "convince", "stakeholder", "buy-in", "buy in", "align", "negotiat",
    "get agreement", "won over", "sell the idea",
  ],
  impact: [
    "impact", "outcome", "result in", "resulted in", "improv", "increas", "reduc", "saved", "grew",
    "metric", "measurable", "revenue", "cut ", "boosted", "achiev",
  ],
  deadline: [
    "deadline", "pressure", "tight timeline", "time pressure", "priorit", "trade-off", "tradeoff", "trade off",
    "urgent", "crunch", "multiple projects", "competing", "short notice", "under time",
  ],
  customer: [
    "customer", "client", "user feedback", "end user", "end-user", "user experience", "users",
    "user needs", "support ticket", "complaint",
  ],
  growth: [
    "learn", "picked up", "new technology", "new skill", "feedback", "self-taught", "comfort zone",
    "upskill", "grow", "growth", "curious", "outside your expertise",
  ],
  technical: [
    "technical challenge", "complex problem", "hardest", "difficult bug", "debug", "root cause", "outage",
    "incident", "architecture", "performance", "scalab", "scaling", "migration", "refactor", "latency",
  ],
};

function escape(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const PATTERNS: Record<Competency, RegExp> = Object.fromEntries(
  COMPETENCIES.map((c) => [
    c,
    new RegExp(KEYWORDS[c].map((k) => `(?<![a-z])${escape(k.trimEnd())}${k.endsWith(" ") ? "(?![a-z])" : ""}`).join("|"), "i"),
  ])
) as Record<Competency, RegExp>;

/** "12%", "3x", "40 ms": a sign the text has a measurable outcome. */
const NUMBER_OUTCOME = /\d+(?:\.\d+)?\s?(?:%|x\b|times\b|ms\b|hours?\b|days?\b|users\b|k\b|m\b)/i;

/** Competencies mentioned in a piece of text, in the order of COMPETENCIES. */
export function detectCompetencies(text: string): Competency[] {
  const found = COMPETENCIES.filter((c) => PATTERNS[c].test(text));
  if (!found.includes("impact") && NUMBER_OUTCOME.test(text)) found.push("impact");
  return COMPETENCIES.filter((c) => found.includes(c));
}
