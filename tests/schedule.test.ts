import { describe, it, expect } from "vitest";
import { buildSchedule } from "@/lib/pipeline/schedule";
import type { Question, Requirement } from "@/types/kit";

function req(id: string, priority: "must" | "nice"): Requirement {
  return { id, text: `requirement ${id}`, kind: "technical", priority, state: "generated", generation_batch: 0 };
}

function q(id: string, requirement_ids: string[], difficulty: 1 | 2 | 3 = 2): Question {
  return {
    id,
    requirement_ids,
    category: "technical",
    prompt: `prompt ${id}`,
    answer_outline: "outline",
    difficulty,
    state: "generated",
    generation_batch: 0,
  };
}

describe("buildSchedule", () => {
  it("produces exactly the number of days requested", () => {
    const requirements = [req("r1", "must")];
    const questions = [q("q1", ["r1"])];
    for (const days of [1, 3, 5, 14]) {
      const schedule = buildSchedule(questions, requirements, days);
      expect(schedule.days_available).toBe(days);
      expect(schedule.days).toHaveLength(days);
      expect(schedule.days.map((d) => d.day)).toEqual(
        Array.from({ length: days }, (_, i) => i + 1)
      );
    }
  });

  it("every must-have requirement's question appears somewhere in the schedule", () => {
    const requirements = [req("r1", "must"), req("r2", "must"), req("r3", "nice")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"]), q("q3", ["r3"])];
    const schedule = buildSchedule(questions, requirements, 5);
    const scheduledIds = schedule.days.flatMap((d) => d.question_ids);
    expect(scheduledIds).toContain("q1");
    expect(scheduledIds).toContain("q2");
  });

  it("puts must-have and harder questions on earlier days than nice/easier ones", () => {
    const requirements = [req("r1", "must"), req("r2", "nice")];
    // easy nice-to-have question first in the input array, on purpose —
    // the allocator should still reorder it behind the must-have one.
    const questions = [q("q_easy_nice", ["r2"], 1), q("q_hard_must", ["r1"], 3)];
    const schedule = buildSchedule(questions, requirements, 3);

    const dayOfQuestion = (id: string) =>
      schedule.days.find((d) => d.question_ids.includes(id))?.day ?? Infinity;

    expect(dayOfQuestion("q_hard_must")).toBeLessThanOrEqual(dayOfQuestion("q_easy_nice"));
  });

  it("crams everything into a single day when only 1 day is available", () => {
    const requirements = [req("r1", "must"), req("r2", "must")];
    const questions = [q("q1", ["r1"]), q("q2", ["r2"])];
    const schedule = buildSchedule(questions, requirements, 1);
    expect(schedule.days).toHaveLength(1);
    expect(schedule.days[0]?.question_ids.sort()).toEqual(["q1", "q2"]);
  });

  it("leaves honest empty review days when there are far more days than material (e.g. 60-day request)", () => {
    const requirements = [req("r1", "must")];
    const questions = [q("q1", ["r1"])];
    const schedule = buildSchedule(questions, requirements, 60);
    expect(schedule.days).toHaveLength(60);
    const nonEmptyDays = schedule.days.filter((d) => d.question_ids.length > 0);
    const emptyDays = schedule.days.filter((d) => d.question_ids.length === 0);
    expect(nonEmptyDays.length).toBeGreaterThan(0);
    expect(emptyDays.length).toBeGreaterThan(0);
    for (const day of emptyDays) {
      expect(day.minutes).toBe(0);
      expect(day.focus.length).toBeGreaterThan(0); // still has an honest label, not blank
    }
  });

  it("uses only integer minutes, never floats", () => {
    const requirements = [req("r1", "must")];
    const questions = [q("q1", ["r1"], 3), q("q2", ["r1"], 1)];
    const schedule = buildSchedule(questions, requirements, 4);
    for (const day of schedule.days) {
      expect(Number.isInteger(day.minutes)).toBe(true);
    }
  });
});
