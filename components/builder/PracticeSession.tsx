"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Kit, Flashcard } from "@/types/kit";
import { Panel, IdTag } from "@/components/ui/Panel";
import { Button, buttonClass } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

type Confidence = 1 | 2 | 3 | 4 | 5;

const CONFIDENCE_LABELS: Record<Confidence, string> = {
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
  const toast = useToast();
  const [kit, setKit] = useState<Kit>(initialKit);
  const [queue, setQueue] = useState<Flashcard[]>(() => orderByLeastConfident(initialKit.flashcards));
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ratings, setRatings] = useState<Confidence[]>([]);

  const current = queue[position];
  const reviewedCount = kit.flashcards.filter((f) => f.confidence !== null).length;
  const totalCount = kit.flashcards.length;
  const sessionDone = position >= queue.length;

  const recordConfidence = useCallback(
    async (confidence: Confidence) => {
      if (!current || submitting) return;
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
        } else {
          toast.show("Couldn't save that rating — it won't count toward your progress.", "error");
        }
      } catch {
        toast.show("Network error — that rating wasn't saved.", "error");
      } finally {
        setRatings((r) => [...r, confidence]);
        setSubmitting(false);
        setRevealed(false);
        setPosition((p) => p + 1);
      }
    },
    [current, submitting, kitId, toast]
  );

  /** New round from the latest confidences — same ordering a page reload would give. */
  function startNewRound() {
    setQueue(orderByLeastConfident(kit.flashcards));
    setPosition(0);
    setRevealed(false);
    setRatings([]);
  }

  // Keyboard: Space/Enter reveals, 1–5 rates.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (sessionDone || !current) return;

      if (!revealed && (e.key === " " || e.key === "Enter")) {
        e.preventDefault();
        setRevealed(true);
      } else if (revealed && ["1", "2", "3", "4", "5"].includes(e.key)) {
        e.preventDefault();
        recordConfidence(Number(e.key) as Confidence);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, sessionDone, current, recordConfidence]);

  if (totalCount === 0) {
    return (
      <div className="max-w-xl">
        <BackLink kitId={kitId} />
        <Panel className="p-8 text-center">
          <p className="font-sans font-medium text-ink-950 mb-1">No flashcards yet</p>
          <p className="text-sm text-ink-600 font-serif mb-4">Add some from the builder first.</p>
          <Link href={`/kits/${kitId}`} className={buttonClass("secondary")}>
            Open the builder
          </Link>
        </Panel>
      </div>
    );
  }

  const roundPct = queue.length ? (Math.min(position, queue.length) / queue.length) * 100 : 0;

  return (
    <div className="max-w-xl animate-fade-up">
      <BackLink kitId={kitId} />
      <div className="flex items-end justify-between gap-4 mb-1">
        <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Practice</h1>
        <p className="text-xs font-mono text-ink-500 tabular-nums">
          {reviewedCount}/{totalCount} reviewed overall
        </p>
      </div>
      <p className="text-sm text-ink-600 font-serif mb-5">
        {initialKit.role.title} · least-confident cards come up first.
      </p>

      {/* Round progress */}
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden">
          <div className="h-full bg-ink-950 rounded-full transition-[width] duration-500" style={{ width: `${roundPct}%` }} />
        </div>
        <span className="text-xs font-mono text-ink-500 tabular-nums w-16 text-right">
          {sessionDone ? queue.length : position + 1} / {queue.length}
        </span>
      </div>

      {sessionDone ? (
        <SessionSummary ratings={ratings} onRestart={startNewRound} kitId={kitId} />
      ) : (
        current && (
          <div key={current.id} className="animate-fade-up">
            <div className="flip-scene">
              <div className={`flip-card ${revealed ? "is-flipped" : ""}`}>
                {/* Front */}
                <Panel className="flip-face p-6 min-h-[260px] flex flex-col">
                  <div className="flex items-center gap-2 mb-4">
                    <IdTag id={current.id} />
                    <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
                      Question
                    </span>
                    {current.confidence !== null && (
                      <span className="ml-auto text-xs font-mono text-ink-500">
                        last: {CONFIDENCE_LABELS[current.confidence]}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-lg text-ink-950 leading-relaxed flex-1">{current.front}</p>
                  <p className="text-xs font-mono text-ink-400 mt-6 hidden sm:block">
                    Press <Kbd>Space</Kbd> to reveal
                  </p>
                </Panel>

                {/* Back */}
                <Panel className="flip-face flip-back p-6 min-h-[260px] flex flex-col border-ink-950">
                  <div className="flex items-center gap-2 mb-3">
                    <IdTag id={current.id} />
                    <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
                      Answer
                    </span>
                  </div>
                  <p className="font-serif text-sm text-ink-500 leading-relaxed mb-4 pb-4 border-b border-dashed border-ink-200">
                    {current.front}
                  </p>
                  <p className="font-serif text-base text-ink-950 leading-relaxed whitespace-pre-line flex-1">
                    {current.back}
                  </p>
                </Panel>
              </div>
            </div>

            <div className="mt-5 min-h-[88px]">
              {!revealed ? (
                <Button size="lg" onClick={() => setRevealed(true)} className="w-full sm:w-auto">
                  Reveal answer
                </Button>
              ) : (
                <div className="animate-fade-up">
                  <p className="text-xs font-sans text-ink-500 mb-2">
                    How confident were you? <span className="hidden sm:inline font-mono">(press 1–5)</span>
                  </p>
                  <div className="grid grid-cols-5 gap-2">
                    {([1, 2, 3, 4, 5] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={submitting}
                        onClick={() => recordConfidence(n)}
                        className="flex flex-col items-center gap-1 py-2.5 px-1 border border-ink-300 rounded bg-surface hover:border-ink-950 hover:bg-ink-100 active:scale-[0.97] transition-all disabled:opacity-40"
                      >
                        <span className="font-mono text-sm font-medium text-ink-950">{n}</span>
                        <span className="text-[11px] font-sans text-ink-600 leading-tight text-center">
                          {CONFIDENCE_LABELS[n]}
                        </span>
                      </button>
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

function SessionSummary({
  ratings,
  onRestart,
  kitId,
}: {
  ratings: Confidence[];
  onRestart: () => void;
  kitId: string;
}) {
  const counts = ([1, 2, 3, 4, 5] as const).map((n) => ({ n, count: ratings.filter((r) => r === n).length }));
  const max = Math.max(1, ...counts.map((c) => c.count));
  const avg = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
  const weak = ratings.filter((r) => r <= 2).length;

  return (
    <Panel className="p-6 animate-fade-up">
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Round complete</p>
      <p className="font-sans text-xl font-semibold text-ink-950 mb-1">
        {ratings.length} card{ratings.length === 1 ? "" : "s"} reviewed
      </p>
      <p className="text-sm text-ink-600 font-serif mb-6">
        Average confidence <span className="font-mono text-ink-950">{avg.toFixed(1)}</span> / 5
        {weak > 0 ? ` · ${weak} card${weak === 1 ? "" : "s"} still shaky — they'll come up first next round.` : " · nice work."}
      </p>

      <div className="flex items-end gap-3 h-28 mb-6" aria-label="Ratings this round">
        {counts.map(({ n, count }) => (
          <div key={n} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
            <span className="text-xs font-mono text-ink-600 tabular-nums">{count}</span>
            <div
              className="w-full bg-ink-950 rounded-t-sm transition-[height] duration-700"
              style={{ height: `${(count / max) * 70}%`, minHeight: count ? 4 : 1, opacity: count ? 1 : 0.15 }}
            />
            <span className="text-[10px] font-sans text-ink-500 text-center leading-tight">{CONFIDENCE_LABELS[n]}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button onClick={onRestart}>Start another round</Button>
        <Link href={`/kits/${kitId}`} className={buttonClass("secondary")}>
          Back to kit
        </Link>
      </div>
    </Panel>
  );
}

function BackLink({ kitId }: { kitId: string }) {
  return (
    <Link href={`/kits/${kitId}`} className="text-xs font-mono text-ink-500 hover:text-ink-950 inline-block mb-3">
      ← Back to kit
    </Link>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="font-mono text-[11px] border border-ink-300 border-b-2 rounded-sm px-1.5 py-0.5 bg-paper text-ink-700">
      {children}
    </kbd>
  );
}
