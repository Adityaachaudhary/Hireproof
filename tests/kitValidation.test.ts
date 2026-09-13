import { describe, it, expect } from "vitest";
import { validateKit, safeValidateKit } from "@/types/kit";

function validKitCandidate() {
  return {
    source: {
      company: "Acme",
      company_url: "https://acme.example.com",
      role: "Senior Backend Engineer",
      location: "Remote",
      jd_chars: 500,
      researched_at: new Date().toISOString(),
      pages_used: ["https://acme.example.com"],
    },
    company_brief: {
      summary: "Acme builds widgets.",
      what_they_do: "Widget manufacturing SaaS.",
      sources: ["https://acme.example.com"],
    },
    role: {
      title: "Senior Backend Engineer",
      seniority: "Senior",
      responsibilities: ["Own backend services"],
      requirements: [
        { id: "r1", text: "5+ years with Node.js", kind: "technical", priority: "must" },
      ],
    },
    questions: [
      {
        id: "q1",
        requirement_ids: ["r1"],
        category: "technical",
        prompt: "Describe a scaling challenge you solved.",
        answer_outline: "Bottleneck, diagnosis, fix, result.",
        difficulty: 2,
      },
    ],
    flashcards: [
      { id: "f1", front: "What is idempotency?", back: "Same result on repeat calls.", requirement_ids: ["r1"] },
    ],
    schedule: {
      days_available: 5,
      days: [{ day: 1, focus: "Technical deep dive", question_ids: ["q1"], minutes: 45 }],
    },
    coverage: { uncovered_requirement_ids: [], passes: 1 },
  };
}

describe("Appendix A kit validation", () => {
  it("accepts a well-formed kit", () => {
    const kit = validateKit(validKitCandidate());
    expect(kit.source.company).toBe("Acme");
    // defaults get applied for the state-tracking extension fields
    expect(kit.role.requirements[0]?.state).toBe("generated");
  });

  it("rejects a kit missing a required field", () => {
    const candidate = validKitCandidate();
    // @ts-expect-error deliberately breaking the shape for the test
    delete candidate.source.company;
    const result = safeValidateKit(candidate);
    expect(result.ok).toBe(false);
  });

  it("rejects an invalid requirement priority value", () => {
    const candidate = validKitCandidate();
    candidate.role.requirements[0]!.priority = "urgent" as never;
    const result = safeValidateKit(candidate);
    expect(result.ok).toBe(false);
  });

  it("rejects non-integer minutes in the schedule", () => {
    const candidate = validKitCandidate();
    candidate.schedule.days[0]!.minutes = 45.5 as never;
    const result = safeValidateKit(candidate);
    expect(result.ok).toBe(false);
  });

  it("rejects a difficulty value outside 1-3", () => {
    const candidate = validKitCandidate();
    candidate.questions[0]!.difficulty = 4 as never;
    const result = safeValidateKit(candidate);
    expect(result.ok).toBe(false);
  });

  it("accepts an empty requirements/questions kit (thin JD edge case) as long as shape is valid", () => {
    const candidate = validKitCandidate();
    candidate.role.requirements = [];
    candidate.questions = [];
    candidate.flashcards = [];
    candidate.schedule.days[0]!.question_ids = [];
    candidate.coverage = { uncovered_requirement_ids: [], passes: 1 };
    const result = safeValidateKit(candidate);
    expect(result.ok).toBe(true);
  });
});
