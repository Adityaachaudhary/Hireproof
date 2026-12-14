"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Panel, IdTag } from "@/components/ui/Panel";
import { Button, Spinner } from "@/components/ui/Button";
import type { QueueItem } from "@/lib/practice/queue";
import type { Rating } from "@/lib/practice/srs";
import { useReviewSync } from "@/lib/practice/useReviewSync";

export const CONFIDENCE_LABELS: Record<Rating, string> = {
  1: "No idea",
  2: "Shaky",
  3: "Okay",
  4: "Confident",
  5: "Nailed it",
};

/** When each rating brings the card back, shown under the buttons. */
const NEXT_HINT: Record<Rating, string> = {
  1: "again soon",
  2: "again soon",
  3: "tomorrow+",
  4: "in a few days",
  5: "later",
};

const KIND_LABEL: Record<QueueItem["kind"], string> = { due: "due", new: "new", ahead: "extra" };

interface Props {
  items: QueueItem[];
  /** Show which kit each card is from (Today's review mixes kits). */
  showKit?: boolean;
  /** Called when the round ends, e.g. to offer more cards. */
  doneActions?: React.ReactNode;
}

/**
 * Flip-card review with spaced-repetition ratings. Ratings are buffered and
 * saved in batches (useReviewSync). A card rated 1–2 comes back once at the
 * end of the round.
 */
export function ReviewSession({ items, showKit = false, doneActions }: Props) {
  const [queue, setQueue] = useState<QueueItem[]>(items);
  const [position, setPosition] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [ratings, setRatings] = useState<Rating[]>([]);
  const [requeued, setRequeued] = useState<Set<string>>(new Set());
  const sync = useReviewSync();
  const { record, flush } = sync;

  const current = queue[position];
  const sessionDone = position >= queue.length;

  // Save whatever is left as soon as the round ends.
  // flush() is a no-op when nothing is buffered; on failure the user retries from the summary.
  useEffect(() => {
    if (sessionDone) void flush();
  }, [sessionDone, flush]);

  const rate = useCallback(
    (rating: Rating) => {
      if (!current) return;
      record(current.kitId, current.card.id, rating);
      setRatings((r) => [...r, rating]);
      if (rating <= 2 && !requeued.has(current.key)) {
        setRequeued((s) => new Set(s).add(current.key));
        setQueue((q) => [...q, { ...current, kind: "due" }]);
      }
      setRevealed(false);
      setPosition((p) => p + 1);
    },
    [current, requeued, record]
  );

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
        rate(Number(e.key) as Rating);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [revealed, sessionDone, current, rate]);

  const roundPct = queue.length ? (Math.min(position, queue.length) / queue.length) * 100 : 0;

  return (
    <div>
      <div className="flex items-center gap-3 mb-5">
        <div className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden">
          <div className="h-full bg-accent rounded-full transition-[width] duration-500" style={{ width: `${roundPct}%` }} />
        </div>
        <span className="text-xs font-mono text-ink-500 tabular-nums w-16 text-right">
          {sessionDone ? queue.length : position + 1} / {queue.length}
        </span>
      </div>

      {sessionDone ? (
        <SessionSummary ratings={ratings} saving={sync.state === "saving"} failed={sync.state === "error"} onRetry={() => flush()}>
          {doneActions}
        </SessionSummary>
      ) : (
        current && (
          <div key={`${current.key}-${position}`} className="animate-fade-up">
            <div className="flip-scene">
              <div className={`flip-card ${revealed ? "is-flipped" : ""}`}>
                <Panel className="flip-face p-6 min-h-[260px] flex flex-col">
                  <div className="flex items-center gap-2 mb-4 min-w-0">
                    <IdTag id={current.card.id} />
                    <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
                      {KIND_LABEL[current.kind]}
                    </span>
                    {showKit && (
                      <span className="text-xs font-sans text-ink-500 truncate" title={current.kitTitle}>
                        · {current.kitTitle}
                      </span>
                    )}
                    {current.card.confidence !== null && (
                      <span className="ml-auto text-xs font-mono text-ink-500 shrink-0">
                        last: {CONFIDENCE_LABELS[current.card.confidence]}
                      </span>
                    )}
                  </div>
                  <p className="font-serif text-lg text-ink-950 leading-relaxed flex-1">{current.card.front}</p>
                  <p className="text-xs font-mono text-ink-400 mt-6 hidden sm:block">
                    Press <Kbd>Space</Kbd> to reveal
                  </p>
                </Panel>

                <Panel className="flip-face flip-back p-6 min-h-[260px] flex flex-col border-accent/40">
                  <div className="flex items-center gap-2 mb-3">
                    <IdTag id={current.card.id} />
                    <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">Answer</span>
                  </div>
                  <p className="font-serif text-sm text-ink-500 leading-relaxed mb-4 pb-4 border-b border-dashed border-ink-200">
                    {current.card.front}
                  </p>
                  <p className="font-serif text-base text-ink-950 leading-relaxed whitespace-pre-line flex-1">
                    {current.card.back}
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
                        onClick={() => rate(n)}
                        className="flex flex-col items-center gap-1 py-2.5 px-1 border border-ink-300 rounded bg-surface hover:border-ink-400 hover:bg-ink-100 active:scale-[0.97] transition-all"
                      >
                        <span className="font-mono text-sm font-medium text-ink-950">{n}</span>
                        <span className="text-[11px] font-sans text-ink-600 leading-tight text-center">{CONFIDENCE_LABELS[n]}</span>
                        <span className="text-[10px] font-mono text-ink-400 leading-tight text-center hidden sm:block">
                          {NEXT_HINT[n]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {sync.state === "error" && (
              <p className="mt-3 text-xs font-mono text-ink-950" role="alert">
                ✕ Couldn&apos;t save your last ratings — they&apos;ll retry with the next batch.
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
}

function SessionSummary({
  ratings,
  saving,
  failed,
  onRetry,
  children,
}: {
  ratings: Rating[];
  saving: boolean;
  failed: boolean;
  onRetry: () => void;
  children?: React.ReactNode;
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
      <p className="text-sm text-ink-600 font-serif mb-2">
        Average confidence <span className="font-mono text-ink-950">{avg.toFixed(1)}</span> / 5
        {weak > 0
          ? ` · ${weak} shaky rating${weak === 1 ? "" : "s"} — those cards come back soon.`
          : " · nice work. Each card is scheduled for when you're about to forget it."}
      </p>
      <p className="text-xs font-mono text-ink-500 mb-6 flex items-center gap-2" aria-live="polite">
        {saving ? (
          <>
            <Spinner className="w-3 h-3" /> Saving progress…
          </>
        ) : failed ? (
          <>
            ✕ Progress not saved.{" "}
            <button type="button" onClick={onRetry} className="underline font-sans">
              Retry
            </button>
          </>
        ) : (
          <>✓ Progress saved</>
        )}
      </p>

      <div className="flex items-end gap-3 h-28 mb-6" aria-label="Ratings this round">
        {counts.map(({ n, count }) => (
          <div key={n} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
            <span className="text-xs font-mono text-ink-600 tabular-nums">{count}</span>
            <div
              className="w-full bg-accent rounded-t-sm transition-[height] duration-700"
              style={{ height: `${(count / max) * 70}%`, minHeight: count ? 4 : 1, opacity: count ? 1 : 0.15 }}
            />
            <span className="text-[10px] font-sans text-ink-500 text-center leading-tight">{CONFIDENCE_LABELS[n]}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">{children}</div>
    </Panel>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="font-mono text-[11px] border border-ink-300 border-b-2 rounded-sm px-1.5 py-0.5 bg-paper text-ink-700">
      {children}
    </kbd>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="text-xs font-mono text-ink-500 hover:text-ink-950 inline-block mb-3">
      ← {label}
    </Link>
  );
}
