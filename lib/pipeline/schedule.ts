import type { Question, Requirement, Schedule } from "@/types/kit";

function estimateMinutes(q: Question): number {
  return 15 + q.difficulty * 15;
}

function priorityRank(q: Question, requirementById: Map<string, Requirement>): number {
  const hasMust = q.requirement_ids.some((id) => requirementById.get(id)?.priority === "must");
  return hasMust ? 0 : 1;
}

function computeFocus(dayQuestions: Question[]): string {
  if (dayQuestions.length === 0) return "Light review — revisit flashcards";
  const counts: Record<string, number> = {};
  for (const q of dayQuestions) counts[q.category] = (counts[q.category] ?? 0) + 1;
  const sortedEntries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  const topCategory = sortedEntries[0]?.[0] ?? "technical";

  const labels: Record<string, string> = {
    technical: "Technical deep dive",
    behavioural: "Behavioural & collaboration stories",
    "system-design": "System design practice",
    "company-fit": "Company research & culture fit",
  };
  return labels[topCategory] ?? "Mixed review";
}

/**
 * Distributes questions across exactly `daysAvailable` days using a
 * least-loaded-day greedy assignment: process questions in priority
 * order (must-have first, harder first), and assign each one to
 * whichever day currently has the least accumulated minutes. This keeps
 * every day's load balanced instead of dumping overflow onto the final day.
 */
export function buildSchedule(
  questions: Question[],
  requirements: Requirement[],
  daysAvailable: number
): Schedule {
  const requirementById = new Map(requirements.map((r) => [r.id, r]));

  const sorted = [...questions].sort((a, b) => {
    const pa = priorityRank(a, requirementById);
    const pb = priorityRank(b, requirementById);
    if (pa !== pb) return pa - pb;
    return b.difficulty - a.difficulty;
  });

  const dayMinutes = new Array<number>(daysAvailable).fill(0);
  const buckets: Question[][] = Array.from({ length: daysAvailable }, () => []);

  for (const q of sorted) {
    let bestDay = 0;
    for (let d = 1; d < daysAvailable; d++) {
      if (dayMinutes[d]! < dayMinutes[bestDay]!) bestDay = d;
    }
    buckets[bestDay]!.push(q);
    dayMinutes[bestDay] = (dayMinutes[bestDay] ?? 0) + estimateMinutes(q);
  }

  const days = buckets.map((dayQuestions, idx) => ({
    day: idx + 1,
    focus: computeFocus(dayQuestions),
    question_ids: dayQuestions.map((q) => q.id),
    minutes: dayQuestions.reduce((sum, q) => sum + estimateMinutes(q), 0),
  }));

  return { days_available: daysAvailable, days };
}
