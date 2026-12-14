import type { Requirement } from "@/types/kit";
import type { RequirementFit } from "@/types/gap";
import { findCategories, findSkills, textMentionsSkill } from "./skills";
import { estimateExperienceYears, parseRequiredYears } from "./experience";
import { clipEvidence, isListLine, splitResumeLines } from "./evidence";

/**
 * Deterministic half of the hybrid matcher.
 *
 * Rules only DECIDE positive outcomes (strong / partial) for technical
 * requirements that name concrete skills. "Not found" is never decided
 * here — the resume might say the same thing in other words — so those
 * go to the LLM. `fallback` is what we use if the LLM step fails.
 */

export interface PreparedResume {
  text: string;
  lines: string[];
  listLine: boolean[];
  totalYears: number | null;
}

export function prepareResume(text: string, now: Date = new Date()): PreparedResume {
  const lines = splitResumeLines(text);
  return {
    text,
    lines,
    listLine: lines.map(isListLine),
    totalYears: estimateExperienceYears(text, now),
  };
}

export interface RuleOutcome {
  /** A confident decision, or null → ask the LLM. */
  decided: RequirementFit | null;
  /** Used only if the LLM step is unavailable. */
  fallback: RequirementFit;
}

interface Need {
  label: string;
  skills: string[];
}

interface NeedResult {
  need: Need;
  /** Index of the best matching line (narrative preferred), or -1. */
  lineIndex: number;
  narrative: boolean;
}

/** Slashes inside these names don't mean "or". */
const SLASH_NAMES = /ci\s*\/\s*cd|pl\s*\/\s*sql|tcp\s*\/\s*ip|ui\s*\/\s*ux|a\s*\/\s*b/gi;
const ANY_OF = /\bor\b|\/|e\.g\.|\bsuch as\b|\bone of\b|\bsimilar\b|\bequivalent\b|\bfamiliarity with\b|\(/i;

function needsFor(text: string): Need[] {
  const categories = findCategories(text);
  const covered = new Set(categories.flatMap((c) => c.members));
  const needs: Need[] = categories.map((c) => ({ label: c.name, skills: c.members }));
  for (const skill of findSkills(text)) {
    // A skill that belongs to a category already found is covered by it
    // ("cloud infrastructure (AWS or GCP)" → one need, satisfied by any cloud).
    if (covered.has(skill)) continue;
    needs.push({ label: skill, skills: [skill] });
  }
  return needs;
}

function locate(need: Need, resume: PreparedResume): NeedResult {
  let listHit = -1;
  for (let i = 0; i < resume.lines.length; i++) {
    const line = resume.lines[i] ?? "";
    if (!need.skills.some((s) => textMentionsSkill(line, s))) continue;
    if (!resume.listLine[i]) return { need, lineIndex: i, narrative: true };
    if (listHit === -1) listHit = i;
  }
  return { need, lineIndex: listHit, narrative: false };
}

function joinLabels(labels: string[]): string {
  if (labels.length <= 1) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
}

function fallbackFor(req: Requirement, needs: Need[]): RequirementFit {
  if (req.kind === "technical" && needs.length > 0) {
    return {
      requirement_id: req.id,
      match: "missing",
      evidence: null,
      note: `No mention of ${joinLabels(needs.map((n) => n.label))} found in your resume — prepare how you'd ramp up, or related experience you can point to.`,
      source: "rules",
    };
  }
  return {
    requirement_id: req.id,
    match: "unassessed",
    evidence: null,
    note: "Couldn't assess this automatically — re-run the analysis later, or judge it yourself.",
    source: "rules",
  };
}

export function matchRequirementByRules(req: Requirement, resume: PreparedResume): RuleOutcome {
  const needs = needsFor(req.text);
  const fallback = fallbackFor(req, needs);

  if (req.kind !== "technical" || needs.length === 0) return { decided: null, fallback };

  const anyMode = categoriesOrAnyWording(req.text);
  const results = needs.map((n) => locate(n, resume));
  const found = results.filter((r) => r.lineIndex !== -1);

  if (found.length === 0) return { decided: null, fallback };

  const make = (match: "strong" | "partial", best: NeedResult, note: string): RuleOutcome => ({
    decided: {
      requirement_id: req.id,
      match,
      evidence: clipEvidence(resume.lines[best.lineIndex] ?? ""),
      note,
      source: "rules",
    },
    fallback,
  });

  // "All of" requirement with only some skills present → partial.
  if (!anyMode && found.length < results.length) {
    const missing = results.filter((r) => r.lineIndex === -1).map((r) => r.need.label);
    const best = found.find((r) => r.narrative) ?? found[0]!;
    return make(
      "partial",
      best,
      `Your resume shows ${joinLabels(found.map((r) => r.need.label))}, but not ${joinLabels(missing)} — prepare how you'd cover that gap.`
    );
  }

  const relevant = anyMode ? found : results;
  const demonstrated = anyMode ? relevant.some((r) => r.narrative) : relevant.every((r) => r.narrative);
  const best = relevant.find((r) => r.narrative) ?? relevant[0]!;
  const labels = joinLabels((anyMode ? found : results).map((r) => r.need.label));

  let match: "strong" | "partial" = demonstrated ? "strong" : "partial";
  let note = demonstrated
    ? `Your resume shows ${labels} in your experience — be ready to go deep with a concrete example.`
    : `${labels} appears in your skills list but not in a role description — prepare a concrete story of using it.`;

  const requiredYears = parseRequiredYears(req.text);
  if (requiredYears !== null) {
    if (resume.totalYears === null) {
      match = "partial";
      note = `${note} Couldn't confirm ${requiredYears}+ years from your resume dates — be ready to walk through your timeline.`;
    } else if (resume.totalYears < requiredYears) {
      match = "partial";
      note = `Your resume dates suggest ~${resume.totalYears} years of experience vs ${requiredYears}+ asked — emphasise depth and impact over tenure.`;
    }
  }

  return make(match, best, note);
}

function categoriesOrAnyWording(text: string): boolean {
  if (findCategories(text).length > 0) return true;
  return ANY_OF.test(text.replace(SLASH_NAMES, " "));
}
