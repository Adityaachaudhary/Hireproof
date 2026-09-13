import type { Kit, Question, Flashcard } from "@/types/kit";

function nextIdFrom(existingIds: string[], prefix: string): string {
  const max = existingIds.reduce((m, id) => {
    const n = parseInt(id.replace(new RegExp(`^${prefix}`), ""), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `${prefix}${max + 1}`;
}

export function updateCompanyBrief(kit: Kit, patch: Partial<Kit["company_brief"]>): Kit {
  return { ...kit, company_brief: { ...kit.company_brief, ...patch } };
}

export function updateQuestion(kit: Kit, id: string, patch: Partial<Question>): Kit {
  return {
    ...kit,
    questions: kit.questions.map((q) => (q.id === id ? { ...q, ...patch, state: "edited" } : q)),
  };
}

export function moveQuestionCategory(kit: Kit, id: string, category: Question["category"]): Kit {
  return {
    ...kit,
    questions: kit.questions.map((q) => (q.id === id ? { ...q, category, state: "edited" } : q)),
  };
}

export function deleteQuestion(kit: Kit, id: string): Kit {
  return { ...kit, questions: kit.questions.filter((q) => q.id !== id) };
}

export function addManualQuestion(kit: Kit, category: Question["category"]): Kit {
  const id = nextIdFrom(kit.questions.map((q) => q.id), "q");
  const newQuestion: Question = {
    id,
    requirement_ids: [],
    category,
    prompt: "New question — click to edit",
    answer_outline: "",
    difficulty: 2,
    state: "manual",
    generation_batch: kit.coverage.passes,
  };
  return { ...kit, questions: [...kit.questions, newQuestion] };
}

/** Swaps a question with its same-category neighbor above/below, preserving overall array order elsewhere. */
export function reorderQuestion(kit: Kit, id: string, direction: "up" | "down"): Kit {
  const questions = [...kit.questions];
  const category = questions.find((q) => q.id === id)?.category;
  if (!category) return kit;

  const sameCategoryIndices = questions
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => q.category === category)
    .map(({ idx }) => idx);

  const posInCategory = sameCategoryIndices.findIndex((idx) => questions[idx]?.id === id);
  const swapWithPos = direction === "up" ? posInCategory - 1 : posInCategory + 1;
  if (swapWithPos < 0 || swapWithPos >= sameCategoryIndices.length) return kit;

  const indexA = sameCategoryIndices[posInCategory]!;
  const indexB = sameCategoryIndices[swapWithPos]!;
  const temp = questions[indexA]!;
  questions[indexA] = questions[indexB]!;
  questions[indexB] = temp;

  return { ...kit, questions };
}

export function updateFlashcard(kit: Kit, id: string, patch: Partial<Flashcard>): Kit {
  return {
    ...kit,
    flashcards: kit.flashcards.map((f) => (f.id === id ? { ...f, ...patch, state: "edited" } : f)),
  };
}

export function deleteFlashcard(kit: Kit, id: string): Kit {
  return { ...kit, flashcards: kit.flashcards.filter((f) => f.id !== id) };
}

export function addManualFlashcard(kit: Kit): Kit {
  const id = nextIdFrom(kit.flashcards.map((f) => f.id), "f");
  const newCard: Flashcard = {
    id,
    front: "New flashcard front — click to edit",
    back: "New flashcard back — click to edit",
    requirement_ids: [],
    state: "manual",
    generation_batch: kit.coverage.passes,
    confidence: null,
    last_reviewed_at: null,
  };
  return { ...kit, flashcards: [...kit.flashcards, newCard] };
}
