import { createHash } from "node:crypto";

/** Server-only. Identical resubmissions hash the same, so stored feedback is reused (no AI call). */
// Normalised so whitespace/case differences still hit the cache.
export function answerHash(kitId: string, questionKey: string, answer: string): string {
  const normalised = answer.toLowerCase().replace(/\s+/g, " ").trim();
  return createHash("sha256").update(`${kitId}\n${questionKey}\n${normalised}`).digest("hex");
}
