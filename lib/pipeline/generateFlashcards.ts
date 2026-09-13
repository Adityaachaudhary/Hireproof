import type { Flashcard, Question, Requirement } from "@/types/kit";
import type { IdGenerator } from "./idGenerator";

/**
 * Derives flashcards from already-generated questions rather than making
 * a separate LLM call. Design choice (documented in README): the questions
 * have already been coverage-checked against requirements, so building
 * flashcards from them guarantees consistency and costs zero extra
 * rate-limited tokens. One flashcard per requirement (front = the
 * question prompt condensed to a prompt-style front, back = the answer
 * outline), prioritizing must-have requirements first.
 */
export function generateFlashcards(
  questions: Question[],
  requirements: Requirement[],
  generationBatch: number,
  idGen: IdGenerator
): Flashcard[] {
  const requirementById = new Map(requirements.map((r) => [r.id, r]));
  const seenRequirementIds = new Set<string>();
  const flashcards: Flashcard[] = [];

  const byPriority = [...questions].sort((a, b) => {
    const aMust = a.requirement_ids.some((id) => requirementById.get(id)?.priority === "must");
    const bMust = b.requirement_ids.some((id) => requirementById.get(id)?.priority === "must");
    return (aMust ? 0 : 1) - (bMust ? 0 : 1);
  });

  for (const q of byPriority) {
    for (const rid of q.requirement_ids) {
      if (!requirementById.has(rid)) continue; // not in scope for this call (e.g. already covered by a kept card)
      if (seenRequirementIds.has(rid)) continue;
      seenRequirementIds.add(rid);
      flashcards.push({
        id: idGen.nextFlashcardId(),
        front: q.prompt,
        back: q.answer_outline || "(No answer outline captured — edit this card with your own notes.)",
        requirement_ids: [rid],
        state: "generated",
        generation_batch: generationBatch,
        confidence: null,
        last_reviewed_at: null,
      });
    }
  }

  return flashcards;
}
