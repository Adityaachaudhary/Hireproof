"use client";

import { useEffect, useState } from "react";
import { Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { addDays, interviewCountdown, localDay, type InterviewCountdown } from "@/lib/practice/dates";

/** The user's local "today", known only after mount (avoids a server/client mismatch). */
export function useToday(): string | null {
  const [today, setToday] = useState<string | null>(null);
  useEffect(() => setToday(localDay()), []);
  return today;
}

export function countdownText(c: InterviewCountdown): string {
  switch (c.status) {
    case "none":
      return "";
    case "past":
      return `interview was ${c.daysAgo} day${c.daysAgo === 1 ? "" : "s"} ago`;
    case "today":
      return "interview today — good luck";
    case "before-plan":
      return `${c.daysLeft} days to go · plan starts in ${c.startsIn} day${c.startsIn === 1 ? "" : "s"}`;
    case "active":
      return `Day ${c.day} of ${c.totalDays} · ${c.daysLeft} day${c.daysLeft === 1 ? "" : "s"} to go`;
  }
}

/**
 * Interview date picker for a kit's header. Saves with one small PATCH on
 * change; the countdown is computed locally.
 */
export function InterviewDateControl({
  kitId,
  date,
  totalDays,
  onChange,
}: {
  kitId: string;
  date: string | null;
  totalDays: number;
  onChange: (date: string | null) => void;
}) {
  const toast = useToast();
  const today = useToday();
  const [saving, setSaving] = useState(false);

  async function save(next: string | null) {
    if (next === date) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/kits/${kitId}/interview-date`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ interview_date: next }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.show(data?.error?.message ?? "Couldn't save the interview date.", "error");
        return;
      }
      onChange(data.interview_date ?? null);
      toast.show(next ? "Interview date saved — cards will be scheduled before it." : "Interview date cleared.", "success");
    } catch {
      toast.show("Network error — the date wasn't saved.", "error");
    } finally {
      setSaving(false);
    }
  }

  const countdown = today ? interviewCountdown(date, totalDays, today) : null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <label htmlFor="interview-date" className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
        Interview
      </label>
      <input
        id="interview-date"
        type="date"
        value={date ?? ""}
        min={today ?? undefined}
        max={today ? addDays(today, 365) : undefined}
        disabled={saving}
        onChange={(e) => save(e.target.value || null)}
        className="text-xs font-mono border border-ink-300 rounded-sm px-2 py-1 bg-surface focus:outline-none focus:border-ink-950 disabled:opacity-50"
      />
      {saving && <Spinner className="w-3 h-3" />}
      {countdown && countdown.status !== "none" && (
        <span className="text-xs font-mono text-ink-600">{countdownText(countdown)}</span>
      )}
    </div>
  );
}
