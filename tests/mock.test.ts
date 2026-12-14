import { describe, expect, it } from "vitest";
import { answerMetrics, countWords, splitOutline } from "@/lib/mock/text";
import { answerHash } from "@/lib/mock/hash";
import { generateFeedback, validateFeedback, type FeedbackInput } from "@/lib/mock/feedback";
import { MockFeedbackSchema, MockSubmitSchema } from "@/types/mock";

const ANSWER =
  "At my last job our checkout API was timing out under load. I owned the fix. I profiled it and found an N+1 query, " +
  "so I batched the lookups and added a Redis cache in front of the catalogue. Latency dropped from 900ms to 120ms " +
  "and we stopped losing orders at peak.";

const INPUT: FeedbackInput = {
  prompt: "Tell me about a performance problem you fixed.",
  category: "behavioural",
  outlinePoints: ["Describe the problem", "Explain the fix", "Quantify the impact"],
  requirements: ["Experience with high-traffic systems"],
  roleTitle: "Backend Engineer",
  company: "Acme",
  answer: ANSWER,
  durationSec: 90,
  isFollowUp: false,
};

describe("splitOutline", () => {
  it("splits bullet lists into points", () => {
    expect(splitOutline("- Identify the problem\n- Specify the CS concepts used\n- Summarize the outcome.")).toEqual([
      "Identify the problem",
      "Specify the CS concepts used",
      "Summarize the outcome",
    ]);
    expect(splitOutline("1. First\n2) Second")).toEqual(["First", "Second"]);
  });

  it("splits a prose outline into its labelled clauses", () => {
    const points = splitOutline(
      "Describe the platform and community (situation), detail your specific contributions (action), and quantify the impact such as growth (impact)."
    );
    expect(points).toHaveLength(3);
    expect(points[0]).toBe("Describe the platform and community (situation)");
    expect(points[2]).toMatch(/^quantify the impact/);
  });

  it("splits multi-sentence prose by sentence, and keeps a single sentence whole", () => {
    expect(splitOutline("Explain the setup. Then describe the result.")).toEqual(["Explain the setup", "Then describe the result"]);
    expect(splitOutline("Talk about your motivation")).toEqual(["Talk about your motivation"]);
    expect(splitOutline("   ")).toEqual([]);
  });
});

describe("answerMetrics", () => {
  it("counts words, fillers and pace", () => {
    const m = answerMetrics("Um so basically I, um, you know, fixed the bug and basically shipped it", 30);
    expect(m.words).toBe(14);
    expect(m.filler_words).toBe(5);
    expect(m.top_fillers[0]).toBe("um");
    expect(m.words_per_minute).toBe(28);
  });

  it("skips pace for very short or unknown durations", () => {
    expect(answerMetrics("a b c", 5).words_per_minute).toBeNull();
    expect(answerMetrics("a b c", null).duration_sec).toBeNull();
    expect(countWords("  one\ttwo\nthree ")).toBe(3);
  });
});

describe("validateFeedback", () => {
  it("keeps valid fields and verifies the quoted line", () => {
    const f = validateFeedback(
      {
        score: 8.4,
        verdict: "Clear and concrete.",
        covered: [0, 1, 2, 2, 7, -1, "1"],
        strengths: ["Specific numbers", "Owned it", "Clear fix", "extra"],
        improvements: ["Mention trade-offs"],
        star: { situation: true, task: true, action: true, result: true },
        best_line: "Latency dropped from 900ms to 120ms and we stopped losing orders at peak.",
        follow_up: "Why Redis rather than an in-process cache?",
      },
      INPUT
    );
    expect(f.score).toBe(8);
    expect(f.covered).toEqual([0, 1, 2]);
    expect(f.strengths).toHaveLength(3);
    expect(f.star).toEqual({ situation: true, task: true, action: true, result: true });
    expect(f.best_line).toMatch(/^Latency dropped/);
    expect(f.follow_up).toMatch(/Redis/);
    expect(f.metrics.words).toBe(countWords(ANSWER));
    expect(MockFeedbackSchema.safeParse(f).success).toBe(true);
  });

  it("drops an invented quote, clamps the score and caps it when nothing was covered", () => {
    const f = validateFeedback({ score: 15, covered: [], best_line: "I single-handedly saved the company." }, INPUT);
    expect(f.best_line).toBeNull();
    expect(f.score).toBe(3);
    expect(validateFeedback({ score: "nope" }, INPUT).score).toBe(0);
  });

  it("has no STAR check for non-behavioural questions and no follow-up on follow-ups", () => {
    const f = validateFeedback(
      { score: 6, covered: [0], star: { situation: true }, follow_up: "Another one?" },
      { ...INPUT, category: "technical", isFollowUp: true }
    );
    expect(f.star).toBeNull();
    expect(f.follow_up).toBeNull();
  });

  it("doesn't cap the score when the question has no outline (follow-ups)", () => {
    const f = validateFeedback({ score: 7, covered: [0] }, { ...INPUT, outlinePoints: [], isFollowUp: true });
    expect(f.score).toBe(7);
    expect(f.covered).toEqual([]);
  });

  it("makes exactly one generator call per answer", async () => {
    let calls = 0;
    await generateFeedback(INPUT, async () => {
      calls++;
      return { score: 7, covered: [0] };
    });
    expect(calls).toBe(1);
  });
});

describe("answerHash and submit schema", () => {
  it("ignores case and whitespace, but not kit or question", () => {
    const a = answerHash("k1", "q1:", "Hello   World");
    expect(answerHash("k1", "q1:", "hello world")).toBe(a);
    expect(answerHash("k1", "q2:", "hello world")).not.toBe(a);
    expect(answerHash("k2", "q1:", "hello world")).not.toBe(a);
    expect(a).toHaveLength(64);
  });

  it("validates submissions", () => {
    expect(MockSubmitSchema.parse({ question_id: "q1", answer: "x" })).toMatchObject({ mode: "text", duration_sec: null, parent_attempt_id: null });
    expect(MockSubmitSchema.safeParse({ question_id: "q1", answer: "x", parent_attempt_id: "nope" }).success).toBe(false);
    expect(MockSubmitSchema.safeParse({ question_id: "q1", answer: "x".repeat(12001) }).success).toBe(false);
  });
});
