import type { AnswerMetrics } from "@/types/mock";

/**
 * Everything about a mock answer that doesn't need an LLM: splitting the
 * expected outline into points, counting words and filler words.
 * Safe to import in the browser.
 */

const MAX_POINTS = 8;

/**
 * Splits a question's answer_outline into checkable points. Outlines come
 * as bullet lists ("- Identify…\n- Explain…") or as one prose paragraph
 * ("Describe X (situation), detail Y (action), and quantify Z (impact).").
 */
export function splitOutline(outline: string): string[] {
  const text = outline.trim();
  if (!text) return [];

  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•▪●◦]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
  let points = lines.length > 1 ? lines : [];

  if (points.length === 0) {
    const sentences = text.split(/(?<=[.!?])\s+(?=[A-Z])/).map((s) => s.trim()).filter(Boolean);
    points = sentences.length > 1 ? sentences : splitClauses(text);
  }

  return points.map((p) => p.replace(/[.;,]+$/, "").trim()).filter((p) => p.length > 2).slice(0, MAX_POINTS);
}

/** "Describe X (situation), detail Y (action), and quantify Z (impact)." → three clauses. */
function splitClauses(text: string): string[] {
  const parts = text
    .split(/\),\s*(?:and\s+)?|;\s*/)
    .map((p, i, all) => (i < all.length - 1 && p.includes("(") && !p.includes(")") ? `${p})` : p).trim())
    .filter(Boolean);
  return parts.length > 1 ? parts : [text];
}

const FILLERS = ["um", "uh", "erm", "uhm", "basically", "actually", "literally", "you know", "i mean", "sort of", "kind of", "like i said"];
const FILLER_RE = new RegExp(`\\b(${FILLERS.map((f) => f.replace(/ /g, "\\s+")).join("|")})\\b`, "gi");

export function countWords(text: string): number {
  return (text.trim().match(/\S+/g) ?? []).length;
}

export function answerMetrics(answer: string, durationSec: number | null): AnswerMetrics {
  const words = countWords(answer);
  const counts = new Map<string, number>();
  for (const m of answer.matchAll(FILLER_RE)) {
    const f = (m[1] ?? "").toLowerCase().replace(/\s+/g, " ");
    counts.set(f, (counts.get(f) ?? 0) + 1);
  }
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f]) => f);
  const duration = durationSec && durationSec > 0 ? Math.round(durationSec) : null;
  return {
    words,
    filler_words: [...counts.values()].reduce((a, b) => a + b, 0),
    top_fillers: top,
    duration_sec: duration,
    words_per_minute: duration && duration >= 10 ? Math.round((words / duration) * 60) : null,
  };
}
