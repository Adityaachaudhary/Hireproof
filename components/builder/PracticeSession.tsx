"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useRouter } from "next/navigation";
import type { Kit } from "@/types/kit";
import { Panel } from "@/components/ui/Panel";
import { Button, buttonClass } from "@/components/ui/Button";
import { BackLink, ReviewSession } from "@/components/practice/ReviewSession";
import { buildKitQueue, indexReviews, type ReviewRow } from "@/lib/practice/queue";

/**
 * One kit's practice mode. Cards are ordered by spaced repetition: due
 * first, then never-seen cards, then cards not due yet (extra practice).
 * `now` comes from the server so the first render matches on both sides.
 */
export function PracticeSession({
  kitId,
  initialKit,
  reviews = [],
  now,
}: {
  kitId: string;
  initialKit: Kit;
  reviews?: ReviewRow[];
  now: string;
}) {
  const router = useRouter();
  const items = useMemo(
    () =>
      buildKitQueue(
        { id: kitId, title: initialKit.role.title, interview_date: null, flashcards: initialKit.flashcards },
        indexReviews(reviews),
        new Date(now)
      ),
    [kitId, initialKit, reviews, now]
  );

  const due = items.filter((i) => i.kind === "due").length;
  const fresh = items.filter((i) => i.kind === "new").length;

  if (initialKit.flashcards.length === 0) {
    return (
      <div className="max-w-xl">
        <BackLink href={`/kits/${kitId}`} label="Back to kit" />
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

  return (
    <div className="max-w-xl animate-fade-up">
      <BackLink href={`/kits/${kitId}`} label="Back to kit" />
      <div className="flex items-end justify-between gap-4 mb-1">
        <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Practice</h1>
        <p className="text-xs font-mono text-ink-500 tabular-nums">
          {due} due · {fresh} new · {items.length} total
        </p>
      </div>
      <p className="text-sm text-ink-600 font-serif mb-5">
        {initialKit.role.title} · due cards first, then new ones. Each rating schedules the card&apos;s next review.
      </p>

      <ReviewSession
        // A refresh brings new server data (and a new `now`), which starts a fresh round.
        key={now}
        items={items}
        doneActions={
          <>
            <Button onClick={() => router.refresh()}>Start another round</Button>
            <Link href="/today" className={buttonClass("secondary")}>
              Today&apos;s review
            </Link>
            <Link href={`/kits/${kitId}`} className={buttonClass("ghost")}>
              Back to kit
            </Link>
          </>
        }
      />
    </div>
  );
}
