import { describe, expect, it } from "vitest";
import type { Kit, Question, Requirement } from "@/types/kit";
import { StoryInputSchema, themeFromParam, type Story } from "@/types/story";
import { detectCompetencies } from "@/lib/story/competencies";
import { contentWords, matchStoriesToKit } from "@/lib/story/match";
import { draftStoriesFromResume, validateDrafts } from "@/lib/story/draftFromResume";

function req(id: string, text: string, kind: Requirement["kind"] = "behavioural"): Requirement {
  return { id, text, kind, priority: "must", state: "generated", generation_batch: 0 };
}

function q(id: string, prompt: string, category: Question["category"] = "behavioural", requirement_ids: string[] = []): Question {
  return { id, prompt, category, requirement_ids, answer_outline: "", difficulty: 2, state: "generated", generation_batch: 0 };
}

function kitWith(questions: Question[], requirements: Requirement[] = []): Kit {
  return {
    source: { company: "Acme", company_url: "https://acme.test", role: "Engineer", location: "", jd_chars: 100, researched_at: "", pages_used: [] },
    company_brief: { summary: "", what_they_do: "", sources: [] },
    role: { title: "Engineer", seniority: "", responsibilities: [], requirements },
    questions,
    flashcards: [],
    schedule: { days_available: 1, days: [] },
    coverage: { uncovered_requirement_ids: [], passes: 1 },
  };
}

function story(id: string, partial: Partial<Story>): Story {
  return {
    id,
    title: "",
    situation: "",
    task: "",
    action: "",
    result: "",
    competencies: [],
    source: "manual",
    created_at: "2026-12-01T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
    ...partial,
  };
}

describe("detectCompetencies", () => {
  it("finds the themes of common behavioural questions", () => {
    expect(detectCompetencies("Tell me about a time you disagreed with your manager")).toContain("conflict");
    expect(detectCompetencies("Describe a project that failed and what you learned")).toEqual(
      expect.arrayContaining(["failure", "growth"])
    );
    expect(detectCompetencies("How do you convince stakeholders to adopt your idea?")).toContain("influence");
    expect(detectCompetencies("Tell me about working under a tight deadline")).toContain("deadline");
  });

  it("matches word starts only", () => {
    // "pleaded" must not trigger leadership via "lead".
    expect(detectCompetencies("She pleaded with the vendor")).not.toContain("leadership");
    expect(detectCompetencies("I led the rollout")).toContain("leadership");
  });

  it("treats a measurable number as impact", () => {
    expect(detectCompetencies("Cut p95 by 40% across the board")).toContain("impact");
  });

  it("returns themes in canonical order without duplicates", () => {
    const found = detectCompetencies("conflict, conflict, mentor, leadership");
    expect(found).toEqual(["leadership", "conflict"]);
  });
});

describe("contentWords", () => {
  it("drops stopwords and short words, and stems simple suffixes", () => {
    const w = contentWords("Tell me about the payments migrations you were leading");
    expect(w.has("payment")).toBe(true);
    expect(w.has("migration")).toBe(true);
    expect(w.has("tell")).toBe(false);
    expect(w.has("about")).toBe(false);
  });
});

describe("matchStoriesToKit", () => {
  const kit = kitWith(
    [
      q("q1", "Tell me about a time you had a conflict with a teammate.", "behavioural", ["r1"]),
      q("q2", "Describe a failure and what you learned from it."),
      q("q3", "Why do you want to work at Acme?", "company-fit"),
      q("q4", "Design a rate limiter.", "system-design"),
    ],
    [req("r1", "Works well in cross-functional teams"), req("r2", "Comfortable with ambiguity")]
  );

  const conflictStory = story("s1", {
    title: "Disagreement over the API design",
    action: "I set up a meeting to understand his concerns and we agreed on a compromise.",
    competencies: ["conflict"],
  });
  const failureStory = story("s2", {
    title: "Botched launch",
    situation: "Our launch went wrong because I skipped load testing.",
    result: "I learned to add a checklist.",
    competencies: [],
  });

  it("only considers behavioural and company-fit questions", () => {
    const m = matchStoriesToKit(kit, [conflictStory]);
    expect(m.questions.map((x) => x.question_id)).toEqual(["q1", "q2", "q3"]);
  });

  it("ranks a tagged story first and explains why", () => {
    const m = matchStoriesToKit(kit, [failureStory, conflictStory]);
    const q1 = m.questions.find((x) => x.question_id === "q1")!;
    expect(q1.suggestions[0]?.story_id).toBe("s1");
    expect(q1.suggestions[0]?.shared_competencies).toContain("conflict");
  });

  it("uses themes detected from the story text when it has no tags", () => {
    const m = matchStoriesToKit(kit, [failureStory]);
    const q2 = m.questions.find((x) => x.question_id === "q2")!;
    expect(q2.suggestions.map((s) => s.story_id)).toEqual(["s2"]);
  });

  it("a tag outranks a theme only detected in the text", () => {
    const tagged = story("tagged", { title: "A", action: "Did things.", competencies: ["failure"] });
    const detected = story("detected", { title: "B", action: "It failed.", competencies: [] });
    const m = matchStoriesToKit(kitWith([q("q1", "Tell me about a failure")]), [detected, tagged]);
    expect(m.questions[0]?.suggestions.map((s) => s.story_id)).toEqual(["tagged", "detected"]);
  });

  it("suggests nothing for unrelated stories", () => {
    const unrelated = story("s9", { title: "Holiday", action: "Visited Rome." });
    const m = matchStoriesToKit(kit, [unrelated]);
    expect(m.answered).toBe(0);
  });

  it("reports themes the kit asks about that no story covers, including requirement-only ones", () => {
    const m = matchStoriesToKit(kit, [conflictStory]);
    expect(m.gaps).toEqual(expect.arrayContaining(["failure", "ambiguity", "collaboration"]));
    expect(m.gaps).not.toContain("conflict");
    expect(m.covered).toContain("conflict");
  });

  it("caps suggestions at two per question", () => {
    const many = ["a", "b", "c"].map((id) => story(id, { title: id, action: "x", competencies: ["conflict"] }));
    const m = matchStoriesToKit(kitWith([q("q1", "Tell me about a conflict")]), many);
    expect(m.questions[0]?.suggestions).toHaveLength(2);
  });
});

const RESUME = `Jane Doe — Backend Engineer
Acme Corp, Senior Engineer, Jan 2021 – Present
• Led migration of the payments service to Kubernetes, cutting deploy time from 40 to 8 minutes
• Mentored 3 junior engineers through their first on-call rotations`;

describe("validateDrafts", () => {
  it("keeps drafts whose quote is in the resume and drops invented ones", () => {
    const drafts = validateDrafts(
      {
        stories: [
          {
            title: "Payments migration",
            situation: "Deploys were slow.",
            task: "Own the migration.",
            action: "I planned and ran the move to Kubernetes.",
            result: "Deploy time fell from 40 to 8 minutes.",
            competencies: ["technical", "impact", "made-up"],
            source_quote: "Led migration of the payments service to Kubernetes",
          },
          {
            title: "Invented story",
            action: "I saved the company.",
            competencies: ["leadership"],
            source_quote: "Saved the company from bankruptcy",
          },
        ],
      },
      RESUME
    );
    expect(drafts).toHaveLength(1);
    expect(drafts[0]?.title).toBe("Payments migration");
    expect(drafts[0]?.competencies).toEqual(["technical", "impact"]);
  });

  it("drops drafts without a title, action or quote, and duplicate quotes", () => {
    const base = { title: "T", action: "A", source_quote: "Mentored 3 junior engineers" };
    const drafts = validateDrafts(
      { stories: [base, { ...base, title: "Again" }, { ...base, action: "" }, null, "x"] },
      RESUME
    );
    expect(drafts).toHaveLength(1);
  });

  it("handles a non-array payload", () => {
    expect(validateDrafts({ stories: "nope" }, RESUME)).toEqual([]);
    expect(validateDrafts({}, RESUME)).toEqual([]);
  });

  it("keeps an empty result rather than inventing one", async () => {
    const drafts = await draftStoriesFromResume(RESUME, async () => ({
      stories: [{ title: "Mentoring", action: "I paired with them weekly.", result: "", source_quote: "Mentored 3 junior engineers" }],
    }));
    expect(drafts[0]?.result).toBe("");
  });
});

describe("StoryInputSchema", () => {
  it("trims, dedupes themes and requires a title", () => {
    const ok = StoryInputSchema.parse({ title: "  My  story ", action: " did it ", competencies: ["conflict", "conflict"] });
    expect(ok.title).toBe("My story");
    expect(ok.action).toBe("did it");
    expect(ok.competencies).toEqual(["conflict"]);
    expect(ok.source).toBe("manual");
    expect(StoryInputSchema.safeParse({ title: "   " }).success).toBe(false);
    expect(StoryInputSchema.safeParse({ title: "x", competencies: ["nope"] }).success).toBe(false);
  });

  it("rejects over-long fields", () => {
    expect(StoryInputSchema.safeParse({ title: "x", action: "a".repeat(2001) }).success).toBe(false);
  });
});

describe("themeFromParam", () => {
  it("accepts only known themes", () => {
    expect(themeFromParam("conflict")).toBe("conflict");
    expect(themeFromParam(["failure"])).toBe("failure");
    expect(themeFromParam("hacking")).toBeNull();
    expect(themeFromParam(undefined)).toBeNull();
  });
});
