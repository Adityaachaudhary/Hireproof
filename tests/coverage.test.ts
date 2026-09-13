import { describe, it, expect } from "vitest";
import { checkCoverage } from "@/lib/pipeline/coverage";
import type { Question, Requirement } from "@/types/kit";

function req(id: string, priority: "must" | "nice"): Requirement {
  return { id, text: `requirement ${id}`, kind: "technical", priority, state: "generated", generation_batch: 0 };
}

function q(id: string, requirement_ids: string[]): Question {
  return {
    id,
    requirement_ids,
    category: "technical",
    prompt: "prompt",
    answer_outline: "outline",
    difficulty: 2,
    state: "generated",
    generation_batch: 0,
  };
}

describe("checkCoverage", () => {
  it("reports no gaps when every requirement has a question", () => {
    const requirements = [req("r1", "must"), req("r2", "nice")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"])];
    const result = checkCoverage(requirements, questions);
    expect(result.uncoveredIds).toEqual([]);
    expect(result.uncoveredMustIds).toEqual([]);
  });

  it("flags a must-have requirement with zero questions", () => {
    const requirements = [req("r1", "must"), req("r2", "must")];
    const questions = [q("q1", ["r1"])];
    const result = checkCoverage(requirements, questions);
    expect(result.uncoveredIds).toEqual(["r2"]);
    expect(result.uncoveredMustIds).toEqual(["r2"]);
  });

  it("flags nice-to-have gaps separately from must-have gaps", () => {
    const requirements = [req("r1", "must"), req("r2", "nice")];
    const questions: Question[] = [];
    const result = checkCoverage(requirements, questions);
    expect(result.uncoveredIds.sort()).toEqual(["r1", "r2"]);
    expect(result.uncoveredMustIds).toEqual(["r1"]);
  });

  it("counts a question that covers multiple requirement ids toward all of them", () => {
    const requirements = [req("r1", "must"), req("r2", "must")];
    const questions = [q("q1", ["r1", "r2"])];
    const result = checkCoverage(requirements, questions);
    expect(result.uncoveredMustIds).toEqual([]);
  });

  it("does not mark a requirement covered by a question referencing an unrelated id", () => {
    const requirements = [req("r1", "must")];
    const questions = [q("q1", ["r99"])];
    const result = checkCoverage(requirements, questions);
    expect(result.uncoveredMustIds).toEqual(["r1"]);
  });
});
