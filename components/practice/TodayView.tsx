"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/ui/Panel";
import { Button, buttonClass } from "@/components/ui/Button";
import { ReviewSession } from "@/components/practice/ReviewSession";
import {
  MAX_DUE_PER_SESSION,
  NEW_CARDS_PER_SESSION,
  buildTodayQueue,
  indexReviews,
  type QueueKit,
  type ReviewRow,
} from "@/lib/practice/queue";
import { computeStreak, interviewCountdown, localDay } from "@/lib/practice/dates";

/**
 * Today's review across all kits. Everything is computed here from data
 * the server page loaded in one go: no extra requests until ratings are
 * saved (in batches).
 */
export function TodayView({
  kits,
  reviews,
  practiceDays,
  now,
}: {
  kits: QueueKit[];
  reviews: ReviewRow[];
  practiceDays: string[];
  now: string;
}) {
  const router = useRouter();
  const [started, setStarted] = useState(false);
  // Round 0 = due cards + the first new batch; each later round = the next new batch only.
  const [round, setRound] = useState(0);
  // The user's local day is only known in the browser; render it after mount.
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(localDay()), []);

  const index = useMemo(() => indexReviews(reviews), [reviews]);
  const queue = useMemo(
    () => buildTodayQueue(kits, index, new Date(now), today ?? now.slice(0, 10)),
    [kits, index, now, today]
  );
  const roundItems =
    round === 0
      ? queue.items
      : queue.newItems.slice(round * NEW_CARDS_PER_SESSION, (round + 1) * NEW_CARDS_PER_SESSION);
  const newShown = Math.min(queue.newTotal, (round + 1) * NEW_CARDS_PER_SESSION);
  const streak = today ? computeStreak(practiceDays, today) : null;

  const upcoming = kits
    .filter((k) => k.interview_date && today && k.interview_date >= today)
    .sort((a, b) => (a.interview_date ?? "").localeCompare(b.interview_date ?? ""));

  if (kits.length === 0) {
    return (
      <Panel className="p-8 text-center">
        <p className="font-sans font-semibold text-ink-950 mb-1">Nothing to review yet</p>
        <p className="text-sm font-serif text-ink-600 mb-5">Create a kit and its flashcards will show up here every day.</p>
        <Link href="/kits/new" className={buttonClass()}>
          Create a kit →
        </Link>
      </Panel>
    );
  }

  return (
    <div className="max-w-xl space-y-5 animate-fade-up">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Today</h1>
          <p className="text-sm text-ink-600 font-serif mt-1">
            Due cards from every kit, plus a few new ones. Ten minutes a day beats a night of cramming.
          </p>
        </div>
        <StreakBadge streak={streak} />
      </div>

      {upcoming.length > 0 && today && (
        <Panel className="divide-y divide-ink-100">
          {upcoming.slice(0, 3).map((k) => {
            const c = interviewCountdown(k.interview_date, 0, today);
            const label =
              c.status === "today" ? "interview today" : c.status === "before-plan" || c.status === "active" ? `in ${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"}` : "";
            return (
              <Link key={k.id} href={`/kits/${k.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 hover:bg-ink-100">
                <span className="text-sm font-sans text-ink-950 truncate">{k.title}</span>
                <span className="text-xs font-mono text-ink-600 shrink-0">{label}</span>
              </Link>
            );
          })}
        </Panel>
      )}

      {started ? (
        <ReviewSession
          key={round}
          items={roundItems}
          showKit
          doneActions={
            <>
              {queue.newTotal > newShown && (
                <Button onClick={() => setRound((r) => r + 1)}>
                  {Math.min(NEW_CARDS_PER_SESSION, queue.newTotal - newShown)} more new cards
                </Button>
              )}
              <Button
                variant="secondary"
                onClick={() => {
                  router.refresh();
                  setStarted(false);
                  setRound(0);
                }}
              >
                Refresh queue
              </Button>
              <Link href="/dashboard" className={buttonClass("ghost")}>
                Your kits
              </Link>
            </>
          }
        />
      ) : queue.items.length === 0 ? (
        <Panel className="p-6">
          <p className="font-sans font-semibold text-ink-950 mb-1">All caught up ✓</p>
          <p className="text-sm font-serif text-ink-600">
            No cards are due and you&apos;ve seen every card. Come back tomorrow — or practise a kit for extra reps.
          </p>
        </Panel>
      ) : (
        <Panel className="p-6">
          <div className="flex gap-8 mb-5">
            <Stat label="Due" value={queue.dueTotal} />
            <Stat label="New" value={Math.min(NEW_CARDS_PER_SESSION, queue.newTotal)} />
            <Stat label="Est. time" value={`${Math.max(1, Math.round(queue.items.length * 0.4))} min`} />
          </div>
          <Button size="lg" onClick={() => setStarted(true)}>
            Start today&apos;s review ({queue.items.length} cards) →
          </Button>
          {queue.dueTotal > MAX_DUE_PER_SESSION && (
            <p className="text-xs font-mono text-ink-500 mt-3">
              Showing the {MAX_DUE_PER_SESSION} most overdue cards first.
            </p>
          )}
        </Panel>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div>
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">{label}</p>
      <p className="font-sans text-xl font-semibold text-ink-950 tabular-nums">{value}</p>
    </div>
  );
}

export function StreakBadge({ streak }: { streak: { current: number; practisedToday: boolean } | null }) {
  if (!streak) return <span className="skeleton h-10 w-24 rounded inline-block" aria-hidden />;
  return (
    <div className="text-right shrink-0" title={streak.practisedToday ? "You've practised today" : "Practise today to keep it going"}>
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">Streak</p>
      <p className="font-sans text-xl font-semibold text-ink-950 tabular-nums">
        {streak.current} day{streak.current === 1 ? "" : "s"}{" "}
        <span className="font-mono text-sm text-ink-500">{streak.practisedToday ? "●" : "○"}</span>
      </p>
    </div>
  );
}
