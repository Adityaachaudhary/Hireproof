"use client";

import { useState } from "react";
import type { Kit, Flashcard } from "@/types/kit";
import { Panel, IdTag } from "@/components/ui/Panel";
import { Button } from "@/components/ui/Button";

const CONFIDENCE_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "No idea",
  2: "Shaky",
  3: "Okay",
  4: "Confident",
  5: "Nailed it",
};

/**
 * Least-confident-first ordering (Section 7's deliberately open point).
 * Never-reviewed cards (confidence === null) are treated as needing the
 * MOST attention — they sort ahead of every reviewed card, including
 * ones rated 1 — since "never assessed" is a bigger gap than "assessed
 * and shaky." Within reviewed cards, ascending confidence. This is a
 * simple confidence-weighted sort rather than a full spaced-repetition
 * interval scheduler — documented tradeoff in the README.
 */
function orderByLeastConfident(flashcards: Flashcard[]): Flashcard[] {
  return [...flashcards].sort((a, b) => {
    const aRank = a.confidence === null ? -1 : a.confidence;
    const bRank = b.confidence === null ? -1 : b.confidence;
    return aRank - bRank;
  });
}

export function PracticeSession({ kitId, initialKit }: { kitId: string; initialKit: Kit }) {
  const [kit, setKit] = useState<Kit>(initialKit);
  const [queue] = useState<Flashcard[]>(() => orderByLeastConfident(initialKit.flashcards));
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const current = queue[position];
  const reviewedCount = kit.flashcards.filter((f) => f.confidence !== null).length;
  const totalCount = kit.flashcards.length;

  const sessionDone = position >= queue.length;

  async function recordConfidence(confidence: 1 | 2 | 3 | 4 | 5) {
    if (!current) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/kits/${kitId}/practice`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ flashcard_id: current.id, confidence }),
      });
      if (res.ok) {
        const data = await res.json();
        setKit(data.kit_data);
      }
    } finally {
      setSubmitting(false);
      setRevealed(false);
      setPosition((p) => p + 1);
    }
  }

  if (totalCount === 0) {
    return (
      <Panel className="p-6 text-center text-sm text-ink-600 font-serif">
        This kit has no flashcards yet — add some from the builder first.
      </Panel>
    );
  }

  return (
    <div className="max-w-lg">
      <h1 className="font-sans text-2xl font-semibold text-ink-950 mb-1">Practice</h1>
      <p className="text-sm text-ink-600 font-serif mb-6">
        {reviewedCount} of {totalCount} cards reviewed so far · least-confident cards come up first.
      </p>

      {sessionDone ? (
        <Panel className="p-6 text-center">
          <p className="font-sans font-medium text-ink-950 mb-1">Session complete</p>
          <p className="text-sm text-ink-600 font-serif mb-4">
            You went through {queue.length} card{queue.length === 1 ? "" : "s"} this round.
          </p>
          <Button onClick={() => window.location.reload()}>Start another round</Button>
        </Panel>
      ) : (
        current && (
          <div>
            <p className="text-xs font-mono text-ink-500 mb-2">
              Card {position + 1} of {queue.length}
            </p>
            <Panel className="p-6 min-h-[220px] flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <IdTag id={current.id} />
                  {current.confidence !== null && (
                    <span className="text-xs font-mono text-ink-500">
                      last rated: {CONFIDENCE_LABELS[current.confidence]}
                    </span>
                  )}
                </div>
                <p className="font-serif text-base text-ink-950 leading-relaxed">{current.front}</p>
                {revealed && (
                  <div className="mt-5 pt-5 border-t border-dashed border-ink-200">
                    <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">Answer</p>
                    <p className="font-serif text-sm text-ink-700 leading-relaxed whitespace-pre-line">{current.back}</p>
                  </div>
                )}
              </div>
            </Panel>

            <div className="mt-4">
              {!revealed ? (
                <Button onClick={() => setRevealed(true)}>Reveal answer</Button>
              ) : (
                <div>
                  <p className="text-xs font-sans text-ink-500 mb-2">How confident were you?</p>
                  <div className="flex gap-2 flex-wrap">
                    {([1, 2, 3, 4, 5] as const).map((n) => (
                      <Button
                        key={n}
                        size="sm"
                        variant="secondary"
                        disabled={submitting}
                        onClick={() => recordConfidence(n)}
                      >
                        {n} · {CONFIDENCE_LABELS[n]}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )
      )}
    </div>
  );
}
