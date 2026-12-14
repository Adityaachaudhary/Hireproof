import { describe, it, expect } from "vitest";
import type { Requirement } from "@/types/kit";
import type { RequirementFit } from "@/types/gap";
import { findSkills, findCategories, textMentionsSkill } from "@/lib/gap/skills";
import { parseRequiredYears, estimateExperienceYears } from "@/lib/gap/experience";
import { verifyEvidence, isListLine, splitResumeLines, clipEvidence } from "@/lib/gap/evidence";
import { matchRequirementByRules, prepareResume } from "@/lib/gap/ruleMatcher";
import { analyzeFit, mergeAiAssessment } from "@/lib/gap/analyzeFit";
import { computeFitScore, fingerprintRequirements } from "@/lib/gap/score";
import type { AiAssessor } from "@/lib/gap/aiMatcher";

const NOW = new Date("2026-12-01T00:00:00Z");

function req(
  id: string,
  text: string,
  kind: Requirement["kind"] = "technical",
  priority: Requirement["priority"] = "must"
): Requirement {
  return { id, text, kind, priority, state: "generated", generation_batch: 0 };
}

const RESUME = `Jane Doe
Senior Software Engineer

Experience
Acme Corp — Senior Engineer, Jan 2021 – Present
• Built a React and TypeScript dashboard used by 40k customers
• Designed PostgreSQL schemas and REST APIs in Node.js for billing
Globex — Software Engineer, 06/2018 - 12/2020
• Migrated services to Docker and deployed them on AWS

Skills: Python, Kafka, Redis, GraphQL, Terraform

Education
B.Tech Computer Science, Some University, 2014 - 2018`;

describe("skills dictionary", () => {
  it("matches aliases case-insensitively", () => {
    expect(findSkills("Strong Postgres and k8s experience")).toEqual(expect.arrayContaining(["PostgreSQL", "Kubernetes"]));
  });

  it("does not match Java inside JavaScript", () => {
    expect(textMentionsSkill("JavaScript developer", "Java")).toBe(false);
    expect(textMentionsSkill("Java and Spring Boot", "Java")).toBe(true);
  });

  it("handles symbol names like C++, C# and .NET", () => {
    expect(findSkills("C++ and C# on .NET")).toEqual(expect.arrayContaining(["C++", "C#", ".NET"]));
  });

  it("treats Go case-sensitively so the English word 'go' is ignored", () => {
    expect(textMentionsSkill("ready to go the extra mile", "Go")).toBe(false);
    expect(textMentionsSkill("Services written in Go", "Go")).toBe(true);
    expect(textMentionsSkill("golang microservices", "Go")).toBe(true);
  });

  it("does not treat everyday words as skills", () => {
    expect(textMentionsSkill("worked with the rest of the team", "REST")).toBe(false);
    expect(textMentionsSkill("Spring 2020 internship", "Spring")).toBe(false);
  });

  it("finds categories", () => {
    expect(findCategories("Familiarity with cloud infrastructure").map((c) => c.name)).toContain("Cloud platforms");
  });
});

describe("experience", () => {
  it("parses required years", () => {
    expect(parseRequiredYears("5+ years of professional experience")).toBe(5);
    expect(parseRequiredYears("3-5 years with React")).toBe(3);
    expect(parseRequiredYears("at least five years of Python")).toBe(5);
    expect(parseRequiredYears("Experience with React")).toBeNull();
  });

  it("estimates total experience, merging roles and ignoring education", () => {
    // Jun 2018 → Dec 2020 (2.5y) + Jan 2021 → Dec 2026 (~5.9y) ≈ 8.5; the 2014–2018 degree is ignored.
    expect(estimateExperienceYears(RESUME, NOW)).toBe(8.5);
  });

  it("returns null with no date ranges", () => {
    expect(estimateExperienceYears("No dates here at all.", NOW)).toBeNull();
  });
});

describe("evidence", () => {
  it("verifies verbatim quotes, tolerant of whitespace, case and ellipses", () => {
    expect(verifyEvidence("built a react and typescript   dashboard", RESUME)).toBe(true);
    expect(verifyEvidence("…Migrated services to Docker…", RESUME)).toBe(true);
  });

  it("rejects paraphrased or invented quotes", () => {
    expect(verifyEvidence("Led a team of 10 engineers", RESUME)).toBe(false);
    expect(verifyEvidence("React", RESUME)).toBe(false); // too short to count as evidence
  });

  it("tells skills lists from narrative lines", () => {
    expect(isListLine("Skills: Python, Kafka, Redis")).toBe(true);
    expect(isListLine("React, Vue, Angular, Svelte, Node.js")).toBe(true);
    expect(isListLine("Built a React and TypeScript dashboard used by 40k customers")).toBe(false);
  });

  it("splits lines and clips evidence to a verbatim prefix", () => {
    expect(splitResumeLines("a\n\n• b\n- c")).toEqual(["a", "b", "c"]);
    const long = "word ".repeat(100).trim();
    const clipped = clipEvidence(long);
    expect(clipped.length).toBeLessThanOrEqual(220);
    expect(long.startsWith(clipped)).toBe(true);
  });
});

describe("rule matcher", () => {
  const resume = prepareResume(RESUME, NOW);

  it("decides strong for skills shown in experience", () => {
    const { decided } = matchRequirementByRules(req("r1", "Strong proficiency with TypeScript and React"), resume);
    expect(decided?.match).toBe("strong");
    expect(decided?.evidence).toContain("React and TypeScript dashboard");
    expect(decided?.source).toBe("rules");
  });

  it("decides partial for skills only in the skills list", () => {
    const { decided } = matchRequirementByRules(req("r1", "Experience with Kafka"), resume);
    expect(decided?.match).toBe("partial");
  });

  it("decides partial when an all-of requirement is only partly met", () => {
    const { decided } = matchRequirementByRules(req("r1", "Experience with React and Angular"), resume);
    expect(decided?.match).toBe("partial");
    expect(decided?.note).toContain("Angular");
  });

  it("treats 'or' and categories as any-of", () => {
    expect(matchRequirementByRules(req("r1", "AWS or GCP experience"), resume).decided?.match).toBe("strong");
    expect(
      matchRequirementByRules(req("r2", "Familiarity with cloud infrastructure (AWS or GCP)"), resume).decided?.match
    ).toBe("strong");
  });

  it("downgrades when resume years are below the requirement", () => {
    const { decided } = matchRequirementByRules(req("r1", "10+ years of React"), resume);
    expect(decided?.match).toBe("partial");
    expect(decided?.note).toMatch(/8\.5 years/);
  });

  it("never decides 'missing' — that goes to the AI, with a rules fallback", () => {
    const outcome = matchRequirementByRules(req("r1", "Experience with Rust"), resume);
    expect(outcome.decided).toBeNull();
    expect(outcome.fallback.match).toBe("missing");
  });

  it("leaves behavioural requirements to the AI", () => {
    const outcome = matchRequirementByRules(req("r1", "Mentors junior engineers", "behavioural"), resume);
    expect(outcome.decided).toBeNull();
    expect(outcome.fallback.match).toBe("unassessed");
  });
});

describe("merging AI output", () => {
  const pending = [req("r2", "Mentoring", "behavioural"), req("r3", "Experience with Rust")];
  const fallbacks = new Map<string, RequirementFit>([
    ["r2", { requirement_id: "r2", match: "unassessed", evidence: null, note: "fb", source: "rules" }],
    ["r3", { requirement_id: "r3", match: "missing", evidence: null, note: "fb", source: "rules" }],
  ]);

  it("drops unverifiable evidence and downgrades strong → partial", () => {
    const out = mergeAiAssessment(
      pending,
      fallbacks,
      {
        items: [{ id: "r2", match: "strong", evidence: "Mentored 5 junior engineers", tip: "Use the billing story." }],
        talking_points: [],
      },
      RESUME
    );
    expect(out[0]).toMatchObject({ requirement_id: "r2", match: "partial", evidence: null, source: "ai" });
  });

  it("keeps verified evidence", () => {
    const out = mergeAiAssessment(
      pending,
      fallbacks,
      {
        items: [{ id: "r2", match: "strong", evidence: "Designed PostgreSQL schemas and REST APIs", tip: "t" }],
        talking_points: [],
      },
      RESUME
    );
    expect(out[0]?.match).toBe("strong");
    expect(out[0]?.evidence).toBe("Designed PostgreSQL schemas and REST APIs");
  });

  it("ignores invented ids and falls back for skipped ones", () => {
    const out = mergeAiAssessment(
      pending,
      fallbacks,
      { items: [{ id: "r99", match: "strong", evidence: "", tip: "" }], talking_points: [] },
      RESUME
    );
    expect(out.map((o) => o.requirement_id)).toEqual(["r2", "r3"]);
    expect(out[1]).toEqual(fallbacks.get("r3"));
  });

  it("rejects invalid match values", () => {
    const out = mergeAiAssessment(
      pending,
      fallbacks,
      { items: [{ id: "r3", match: "excellent", evidence: "", tip: "" }], talking_points: [] },
      RESUME
    );
    expect(out[1]).toEqual(fallbacks.get("r3"));
  });
});

describe("analyzeFit (hybrid)", () => {
  const requirements = [
    req("r1", "Strong proficiency with TypeScript and React"),
    req("r2", "Mentors junior engineers", "behavioural"),
    req("r3", "Experience with Rust", "technical", "nice"),
  ];

  it("sends only undecided requirements to the AI and merges the result", async () => {
    let seen: string[] = [];
    const assessor: AiAssessor = async (input) => {
      seen = input.pending.map((r) => r.id);
      return {
        items: [
          { id: "r2", match: "partial", evidence: "", tip: "Prepare a mentoring example." },
          { id: "r3", match: "missing", evidence: "", tip: "Mention eagerness to learn Rust." },
        ],
        talking_points: ["Lead with the customer dashboard.", ""],
      };
    };
    const result = await analyzeFit({
      requirements, resumeText: RESUME, resumeId: "res1", resumeLabel: "Main", roleTitle: "Engineer", company: "X", now: NOW, assessor,
    });
    expect(seen).toEqual(["r2", "r3"]);
    expect(result.items.map((i) => [i.requirement_id, i.match, i.source])).toEqual([
      ["r1", "strong", "rules"],
      ["r2", "partial", "ai"],
      ["r3", "missing", "ai"],
    ]);
    expect(result.talking_points).toEqual(["Lead with the customer dashboard."]);
    expect(result.ai_used).toBe(true);
    expect(result.ai_error).toBeNull();
    // must r1 strong (2) + must r2 partial (1) + nice r3 missing (0) = 3 / 5
    expect(result.fit_score).toBe(60);
  });

  it("still completes from rules when the AI step fails", async () => {
    const result = await analyzeFit({
      requirements, resumeText: RESUME, resumeId: "res1", resumeLabel: "Main", roleTitle: "Engineer", company: "X", now: NOW,
      assessor: async () => { throw new Error("429"); },
    });
    expect(result.ai_used).toBe(false);
    expect(result.ai_error).toBeTruthy();
    expect(result.items.map((i) => i.match)).toEqual(["strong", "unassessed", "missing"]);
  });

  it("skips the AI entirely when rules decide everything", async () => {
    let called = false;
    const result = await analyzeFit({
      requirements: [req("r1", "Experience with React")],
      resumeText: RESUME, resumeId: "res1", resumeLabel: "Main", roleTitle: "Engineer", company: "X", now: NOW,
      assessor: async () => { called = true; return { items: [], talking_points: [] }; },
    });
    expect(called).toBe(false);
    expect(result.ai_used).toBe(false);
    expect(result.fit_score).toBe(100);
  });
});

describe("score & fingerprint", () => {
  it("excludes unassessed items and returns null when nothing is assessed", () => {
    const reqs = [req("r1", "a"), req("r2", "b", "technical", "nice")];
    const items: RequirementFit[] = [
      { requirement_id: "r1", match: "unassessed", evidence: null, note: "", source: "rules" },
      { requirement_id: "r2", match: "unassessed", evidence: null, note: "", source: "rules" },
    ];
    expect(computeFitScore(items, reqs)).toBeNull();
  });

  it("fingerprint is order-independent and changes when text changes", () => {
    const a = [req("r1", "React"), req("r2", "Python")];
    const b = [req("r2", "Python"), req("r1", "React")];
    expect(fingerprintRequirements(a)).toBe(fingerprintRequirements(b));
    expect(fingerprintRequirements(a)).not.toBe(fingerprintRequirements([req("r1", "Vue"), req("r2", "Python")]));
  });
});
