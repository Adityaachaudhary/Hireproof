"use client";

import Link from "next/link";
import type { Kit } from "@/types/kit";
import { Panel, IdTag, CategoryTag } from "@/components/ui/Panel";
import { buttonClass } from "@/components/ui/Button";

/**
 * The kit's "Mock interview" tab: an entry point into /kits/[id]/mock.
 * Purely a list of links — no fetches, no AI calls. Feedback (1 Groq call
 * per submitted answer) only happens on the mock page itself.
 */
export function MockPanel({ kit, kitId }: { kit: Kit; kitId: string }) {
  const questions = kit.questions;

  return (
    <div className="space-y-4">
      <Panel className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-sans font-semibold text-ink-950">Answer out loud, get scored</h2>
          <p className="text-sm text-ink-600 font-serif mt-1 max-w-prose">
            Type or speak an answer to any question. You get a score out of 10, which expected
            points you covered, a STAR check for behavioural questions, and a follow-up question.
            Each submitted answer uses one AI call (40 per day).
          </p>
        </div>
        <Link href={`/kits/${kitId}/mock`} className={`${buttonClass("primary", "md")} shrink-0`}>
          Start mock interview →
        </Link>
      </Panel>

      {questions.length === 0 ? (
        <Panel className="p-5 text-sm text-ink-500 font-serif">This kit has no questions yet.</Panel>
      ) : (
        <Panel className="divide-y divide-ink-100">
          {questions.map((q) => (
            <Link
              key={q.id}
              href={`/kits/${kitId}/mock?q=${encodeURIComponent(q.id)}`}
              className="flex items-start gap-3 px-4 py-3 hover:bg-ink-100 transition-colors"
            >
              <IdTag id={q.id} />
              <span className="flex-1 min-w-0 text-sm text-ink-950 font-serif">{q.prompt}</span>
              <span className="hidden sm:inline-flex shrink-0">
                <CategoryTag category={q.category} />
              </span>
              <span className="shrink-0 text-xs font-mono text-ink-500">answer →</span>
            </Link>
          ))}
        </Panel>
      )}
    </div>
  );
}
