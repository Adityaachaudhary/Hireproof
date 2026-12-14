/**
 * Resume text helpers: splitting into lines, telling skills-list lines
 * from narrative lines, and verifying that a quoted piece of "evidence"
 * really appears in the resume (the LLM is not trusted on this).
 */

const MAX_EVIDENCE_CHARS = 220;
const MIN_EVIDENCE_CHARS = 8;

/** Lowercase, unify quotes/dashes/bullets, collapse whitespace. */
export function normalizeForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‚‛]/g, "'")
    .replace(/[“”„‟]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/[•▪●◦·*]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * True if `quote` appears in the resume (after normalisation). Leading/
 * trailing ellipses and punctuation are ignored, since models often add them.
 */
export function verifyEvidence(quote: string, resumeText: string): boolean {
  const q = normalizeForMatch(quote)
    .replace(/^(\.\.\.|…|["'])+/, "")
    .replace(/(\.\.\.|…|["'.,;:])+$/, "")
    .trim();
  if (q.length < MIN_EVIDENCE_CHARS) return false;
  return normalizeForMatch(resumeText).includes(q);
}

/**
 * Splits a resume into trimmed, non-empty lines. Inline bullets
 * ("• did X • did Y") are split too, so evidence stays specific.
 */
export function splitResumeLines(text: string): string[] {
  return text
    .split(/\r?\n|\s[•▪●◦]\s/)
    .map((l) => l.replace(/^[\s•▪●◦*\-–]+/, "").trim())
    .filter((l) => l.length > 0);
}

const SKILLS_HEADER = /^(technical\s+)?(skills|technologies|tech\s*stack|tools|languages|frameworks|core\s+competencies|expertise)\b\s*[:\-–]/i;

/**
 * Heuristic: is this line a bare skills list ("React, Node.js, AWS, Docker")
 * rather than a sentence describing work? A skill that only appears in
 * list lines counts as "partial" — listed, not demonstrated.
 */
export function isListLine(line: string): boolean {
  if (SKILLS_HEADER.test(line)) return true;
  const parts = line.split(/[,|;•·\/]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 4) return false;
  const avgWords = parts.reduce((n, p) => n + p.split(/\s+/).length, 0) / parts.length;
  return avgWords <= 3;
}

/** A verbatim prefix of the line, at most MAX_EVIDENCE_CHARS long (cut at a word boundary). */
export function clipEvidence(line: string): string {
  if (line.length <= MAX_EVIDENCE_CHARS) return line;
  const cut = line.slice(0, MAX_EVIDENCE_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim();
}
