/**
 * Each pipeline run gets its own IdGenerator instance rather than sharing
 * a module-level counter. This matters because Next.js can process
 * concurrent requests in the same process, and the batch CLI runs many
 * cases in the same process too — a shared global counter would leak
 * ids across unrelated kits and break "every id is stable within a kit."
 */
export function createIdGenerator() {
  let questionCounter = 0;
  let flashcardCounter = 0;
  return {
    nextQuestionId: () => `q${++questionCounter}`,
    nextFlashcardId: () => `f${++flashcardCounter}`,
  };
}
export type IdGenerator = ReturnType<typeof createIdGenerator>;
