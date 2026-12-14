"use client";

import { useEffect, useState } from "react";
import type { Kit } from "@/types/kit";
import { Panel, IdTag, PriorityTag, CategoryTag, Meter } from "@/components/ui/Panel";
import { computeKitStats } from "@/lib/ui/kitStats";

/**
 * "Day done" ticks are a personal study aid, kept in this browser only
 * (localStorage) so they never touch the kit's stored structure.
 */
function useCompletedDays(kitId: string | undefined) {
  const key = kitId ? `prepkit:schedule-done:${kitId}` : null;
  const [done, setDone] = useState<Set<number>>(new Set());

  useEffect(() => {
    if (!key) return;
    try {
      const raw = localStorage.getItem(key);
      if (raw) setDone(new Set(JSON.parse(raw) as number[]));
    } catch {
      // ignore unreadable storage
    }
  }, [key]);

  function toggle(day: number) {
    setDone((prev) => {
      const next = new Set(prev);
      if (next.has(day)) next.delete(day);
      else next.add(day);
      if (key) {
        try {
          localStorage.setItem(key, JSON.stringify([...next]));
        } catch {
          // ignore
        }
      }
      return next;
    });
  }

  return { done, toggle };
}

/**
 * `todayDay`: the plan day matching today, when the kit has an interview
 * date. It replaces "Up next" with "Today".
 */
export function ScheduleView({ kit, kitId, todayDay = null }: { kit: Kit; kitId?: string; todayDay?: number | null }) {
  const questionById = new Map(kit.questions.map((q) => [q.id, q]));
  const { done, toggle } = useCompletedDays(kitId);
  const totalDays = kit.schedule.days.length;
  const doneCount = kit.schedule.days.filter((d) => done.has(d.day)).length;
  const totalMinutes = kit.schedule.days.reduce((n, d) => n + d.minutes, 0);
  const nextDay = todayDay ?? kit.schedule.days.find((d) => !done.has(d.day))?.day;

  return (
    <div>
      {totalDays > 0 && (
        <Panel className="p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6">
          <div className="flex gap-6 text-sm font-sans">
            <div>
              <p className="text-[10px] font-semibold text-ink-400 uppercase tracking-widest">Days done</p>
              <p className="font-semibold text-ink-950 tabular-nums">
                {doneCount} / {totalDays}
              </p>
            </div>
            <div>
              <p className="text-[10px] font-semibold text-ink-400 uppercase tracking-widest">Total study</p>
              <p className="font-semibold text-ink-950 tabular-nums">
                {Math.floor(totalMinutes / 60)}h {totalMinutes % 60}m
              </p>
            </div>
          </div>
          <Meter value={totalDays ? (doneCount / totalDays) * 100 : 0} className="flex-1" />
        </Panel>
      )}

      <ol className="relative space-y-3">
        {kit.schedule.days.map((day) => {
          const isDone = done.has(day.day);
          const isNext = day.day === nextDay;
          return (
            <li key={day.day}>
              <Panel
                className={`p-4 transition-colors ${
                  isNext ? "border-accent/60 ring-1 ring-accent/20" : ""
                } ${isDone ? "bg-paper" : ""}`}
              >
                <div className="flex items-start gap-3">
                  {kitId && (
                    <button
                      type="button"
                      onClick={() => toggle(day.day)}
                      aria-pressed={isDone}
                      aria-label={isDone ? `Mark day ${day.day} as not done` : `Mark day ${day.day} as done`}
                      className={`mt-0.5 w-5 h-5 shrink-0 rounded-sm border flex items-center justify-center text-[11px] transition-colors ${
                        isDone ? "bg-success border-success text-surface" : "border-ink-300 hover:border-accent"
                      }`}
                    >
                      {isDone ? "✓" : ""}
                    </button>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <p className={`font-sans font-medium text-sm ${isDone ? "text-ink-500" : "text-ink-950"}`}>
                        Day {day.day} · <span className="text-ink-600 font-normal">{day.focus}</span>
                        {isNext && (
                          <span className="ml-2 text-[10px] font-sans font-semibold uppercase tracking-widest bg-accent-soft text-accent-ink border border-accent/30 rounded-sm px-1.5 py-0.5 align-middle">
                            {todayDay !== null ? "Today" : "Up next"}
                          </span>
                        )}
                      </p>
                      <span className="font-mono text-xs text-ink-500 shrink-0">{day.minutes} min</span>
                    </div>
                    {day.question_ids.length === 0 ? (
                      <p className="text-sm text-ink-500 font-serif italic">Light day — revisit flashcards.</p>
                    ) : (
                      <ul className={`space-y-1.5 ${isDone ? "opacity-60" : ""}`}>
                        {day.question_ids.map((qid) => {
                          const q = questionById.get(qid);
                          if (!q) return null;
                          return (
                            <li key={qid} className="text-sm font-serif text-ink-800 flex items-center gap-2 min-w-0">
                              <IdTag id={qid} />
                              <CategoryTag category={q.category} />
                              <span className="truncate" title={q.prompt}>
                                {q.prompt}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </div>
              </Panel>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function RoleRequirementsView({ kit }: { kit: Kit }) {
  const uncovered = new Set(kit.coverage.uncovered_requirement_ids);
  const stats = computeKitStats(kit);
  const questionCount = new Map<string, number>();
  for (const q of kit.questions) {
    for (const rid of q.requirement_ids) questionCount.set(rid, (questionCount.get(rid) ?? 0) + 1);
  }

  return (
    <div>
      <Panel className="p-5 mb-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <p className="font-sans font-semibold text-ink-950">{kit.role.title}</p>
            <p className="text-sm text-ink-600 font-serif">
              {[kit.role.seniority, kit.source.location].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="md:w-64">
            <Meter label="covered" value={stats.coveragePct} />
            <p className="text-[11px] font-mono text-ink-500 mt-1 text-right">
              {stats.requirements - uncovered.size} of {stats.requirements} requirements have a question
            </p>
          </div>
        </div>
        {kit.role.responsibilities.length > 0 && (
          <div className="mt-4 pt-4 border-t border-ink-100">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">
              Responsibilities
            </p>
            <ul className="space-y-1.5">
              {kit.role.responsibilities.map((r, i) => (
                <li key={i} className="text-sm font-serif text-ink-700 flex gap-2.5">
                  <span className="text-ink-400 font-mono text-xs mt-0.5">—</span>
                  {r}
                </li>
              ))}
            </ul>
          </div>
        )}
      </Panel>

      {uncovered.size > 0 && (
        <Panel className="p-3 mb-4 bg-warning-soft border-warning/30 text-warning flex gap-2.5 items-start">
          <span aria-hidden className="font-mono text-sm">!</span>
          <p className="text-sm font-sans">
            {uncovered.size} requirement{uncovered.size === 1 ? "" : "s"} still without a question — regenerate the
            relevant question category to close the gap.
          </p>
        </Panel>
      )}

      <div className="space-y-2">
        {kit.role.requirements.map((r) => {
          const count = questionCount.get(r.id) ?? 0;
          return (
            <div
              key={r.id}
              className={`flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 p-3 border rounded bg-surface ${
                uncovered.has(r.id) ? "border-warning/50 border-dashed" : "border-ink-200"
              }`}
            >
              <div className="flex items-center gap-2 shrink-0">
                <IdTag id={r.id} />
                <PriorityTag priority={r.priority} />
                <CategoryTag category={r.kind} />
              </div>
              <p className="text-sm font-serif text-ink-800 flex-1">{r.text}</p>
              {uncovered.has(r.id) ? (
                <span className="text-xs font-mono text-ink-950 shrink-0">no question yet</span>
              ) : (
                <span className="text-xs font-mono text-ink-500 shrink-0">
                  {count} question{count === 1 ? "" : "s"}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
