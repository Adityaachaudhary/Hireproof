"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { computeStreak, localDay } from "@/lib/practice/dates";
import { StreakBadge } from "@/components/practice/TodayView";

/** Dashboard banner: what's due today and the current streak. Counts come from the server. */
export function TodayCard({
  dueTotal,
  newTotal,
  practiceDays,
}: {
  dueTotal: number;
  newTotal: number;
  practiceDays: string[];
}) {
  const [streak, setStreak] = useState<ReturnType<typeof computeStreak> | null>(null);
  useEffect(() => setStreak(computeStreak(practiceDays, localDay())), [practiceDays]);

  const nothing = dueTotal === 0 && newTotal === 0;
  return (
    <div className="bg-surface border border-accent/30 border-l-4 border-l-accent rounded-lg shadow-card p-4 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-0.5">Today</p>
        <p className="font-sans font-semibold text-ink-950">
          {nothing
            ? "All caught up — nothing due."
            : `${dueTotal} card${dueTotal === 1 ? "" : "s"} due${newTotal > 0 ? ` · ${newTotal} new to learn` : ""}`}
        </p>
        <p className="text-sm font-serif text-ink-600">
          {streak && !streak.practisedToday && streak.current > 0
            ? `Practise today to keep your ${streak.current}-day streak.`
            : "Short daily reviews across all your kits."}
        </p>
      </div>
      <div className="flex items-center gap-5 shrink-0">
        <StreakBadge streak={streak} />
        <Link href="/today" className={buttonClass(nothing ? "secondary" : "primary")}>
          {nothing ? "Open Today" : "Start review →"}
        </Link>
      </div>
    </div>
  );
}
