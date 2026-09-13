import { describe, it, expect } from "vitest";
import { regenerateFlashcards, regenerateSchedule } from "@/lib/pipeline/regenerate";
import type { Flashcard, Question, Requirement } from "@/types/kit";

function req(id: string, priority: "must" | "nice" = "must"): Requirement {
  return { id, text: `requirement ${id}`, kind: "technical", priority, state: "generated", generation_batch: 0 };
}

function q(id: string, requirement_ids: string[]): Question {
  return {
    id,
    requirement_ids,
    category: "technical",
    prompt: `prompt ${id}`,
    answer_outline: "outline",
    difficulty: 2,
    state: "generated",
    generation_batch: 0,
  };
}

describe("regenerateFlashcards", () => {
  it("keeps user-edited and manual flashcards untouched", () => {
    const requirements = [req("r1"), req("r2")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"])];
    const current: Flashcard[] = [
      { id: "f1", front: "My custom question", back: "My custom answer", requirement_ids: ["r1"], state: "edited", generation_batch: 0, confidence: null, last_reviewed_at: null },
    ];

    const result = regenerateFlashcards(current, questions, requirements, 2);

    const kept = result.find((f) => f.id === "f1");
    expect(kept).toBeDefined();
    expect(kept?.front).toBe("My custom question");
    expect(kept?.state).toBe("edited");

    // r2 wasn't covered by the kept edited card, so it should get a fresh derived one.
    const freshForR2 = result.find((f) => f.requirement_ids.includes("r2"));
    expect(freshForR2).toBeDefined();
    expect(freshForR2?.state).toBe("generated");

    // r1 already covered by the kept card — should not get a duplicate generated one.
    const duplicateForR1 = result.filter((f) => f.requirement_ids.includes("r1"));
    expect(duplicateForR1).toHaveLength(1);
  });

  it("does not collide ids between kept and freshly generated flashcards", () => {
    const requirements = [req("r1"), req("r2"), req("r3")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"]), q("q3", ["r3"])];
    const current: Flashcard[] = [
      { id: "f2", front: "manual", back: "manual", requirement_ids: ["r2"], state: "manual", generation_batch: 0, confidence: null, last_reviewed_at: null },
    ];
    const result = regenerateFlashcards(current, questions, requirements, 3);
    const ids = result.map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length); // no duplicate ids
  });
});

describe("regenerateSchedule", () => {
  it("recomputes a full schedule from the current question set", () => {
    const requirements = [req("r1"), req("r2")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"])];
    const schedule = regenerateSchedule(questions, requirements, 4);
    expect(schedule.days).toHaveLength(4);
    const scheduledIds = schedule.days.flatMap((d) => d.question_ids);
    expect(scheduledIds.sort()).toEqual(["q1", "q2"]);
  });

  it("includes a manually added question that has no requirement link", () => {
    const requirements = [req("r1")];
    const manualQuestion = q("q_manual", []);
    const questions = [q("q1", ["r1"]), manualQuestion];
    const schedule = regenerateSchedule(questions, requirements, 2);
    const scheduledIds = schedule.days.flatMap((d) => d.question_ids);
    expect(scheduledIds).toContain("q_manual");
  });
});
