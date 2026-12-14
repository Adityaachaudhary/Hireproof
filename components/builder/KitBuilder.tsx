"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Kit, Question } from "@/types/kit";
import { Panel, Meter } from "@/components/ui/Panel";
import { Spinner, buttonClass } from "@/components/ui/Button";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import { useToast } from "@/components/ui/Toast";
import { updateCompanyBrief } from "@/lib/builder/kitEdits";
import { computeKitStats } from "@/lib/ui/kitStats";
import { RegenerateButton } from "@/components/builder/RegenerateButton";
import { QuestionsPanel } from "@/components/builder/QuestionsPanel";
import { FlashcardsPanel } from "@/components/builder/FlashcardsPanel";
import { ScheduleView, RoleRequirementsView } from "@/components/builder/ScheduleAndRole";
import { FitPanel } from "@/components/builder/FitPanel";
import { StoriesPanel } from "@/components/builder/StoriesPanel";
import { MockPanel } from "@/components/builder/MockPanel";
import type { GapAnalysis } from "@/types/gap";
import { InterviewDateControl, useToday } from "@/components/practice/InterviewDate";
import { interviewCountdown } from "@/lib/practice/dates";
import { ApplicationControl } from "@/components/application/ApplicationControl";
import { DEFAULT_APPLICATION, type ApplicationInfo } from "@/types/application";

type Tab = "brief" | "role" | "fit" | "questions" | "stories" | "mock" | "flashcards" | "schedule";
const TABS: { id: Tab; label: string }[] = [
  { id: "brief", label: "Company brief" },
  { id: "role", label: "Role & requirements" },
  { id: "fit", label: "Your fit" },
  { id: "questions", label: "Questions" },
  { id: "stories", label: "Stories" },
  { id: "mock", label: "Mock interview" },
  { id: "flashcards", label: "Flashcards" },
  { id: "schedule", label: "Schedule" },
];

const SAVE_DEBOUNCE_MS = 1000;

type SaveState = "idle" | "saving" | "saved" | "error";

const SECTION_LABEL: Record<string, string> = {
  company_brief: "Company brief",
  schedule: "Schedule",
  technical: "Technical questions",
  behavioural: "Behavioural questions",
  "system-design": "System design questions",
  "company-fit": "Company fit questions",
};

export function KitBuilder({
  kitId,
  initialKit,
  days: initialDays,
  initialGapAnalysis = null,
  initialInterviewDate = null,
  initialApplication = DEFAULT_APPLICATION,
}: {
  kitId: string;
  initialKit: Kit;
  days: number;
  initialGapAnalysis?: GapAnalysis | null;
  initialInterviewDate?: string | null;
  initialApplication?: ApplicationInfo;
}) {
  const toast = useToast();
  const [kit, setKit] = useState<Kit>(initialKit);
  // Stored in kits.gap_analysis, separate from kit_data — never part of autosave.
  const [gapAnalysis, setGapAnalysis] = useState<GapAnalysis | null>(initialGapAnalysis);
  const [days, setDays] = useState(initialDays);
  // Stored in kits.interview_date, outside kit_data — never part of autosave.
  const [interviewDate, setInterviewDate] = useState<string | null>(initialInterviewDate);
  const today = useToday();
  const countdown = today ? interviewCountdown(interviewDate, kit.schedule.days.length, today) : null;
  const todayPlanDay = countdown?.status === "active" ? countdown.day : null;
  const [rescheduling, setRescheduling] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("brief");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);
  // True while there are local edits the server hasn't confirmed yet.
  const dirty = useRef(false);
  const latestKit = useRef(kit);
  latestKit.current = kit;

  const persist = useCallback(async (kitToSave: Kit) => {
    setSaveState("saving");
    try {
      const res = await fetch(`/api/kits/${kitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kit_data: kitToSave }),
      });
      if (res.ok && latestKit.current === kitToSave) dirty.current = false;
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }, [kitId]);

  // Debounced autosave — keeps typing feeling immediate (local state updates
  // instantly) while avoiding a network round-trip on every keystroke
  // (Section 12: "feel immediate rather than round-tripping for every keystroke").
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    dirty.current = true;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persist(kit), SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [kit, persist]);

  // Warn before closing the tab / reloading while edits are still unsaved.
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirty.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  async function handleReschedule(newDays: number) {
    setRescheduling(true);
    try {
      const res = await fetch(`/api/kits/${kitId}/reschedule`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: newDays }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.kit_data) {
        setKit(data.kit_data as Kit);
        setDays(newDays);
        setSaveState("saved");
        toast.show(`Schedule updated to ${newDays} day${newDays === 1 ? "" : "s"}.`, "success");
      } else {
        toast.show(data?.error?.message ?? "Couldn't update the schedule — please try again.", "error");
      }
    } catch {
      toast.show("Network error while rescheduling — please try again.", "error");
    } finally {
      setRescheduling(false);
    }
  }

  async function handleRegenerate(section: "company_brief" | "schedule" | Question["category"]) {
    setRegeneratingSection(section);
    const label = SECTION_LABEL[section] ?? "Section";
    try {
      const res = await fetch(`/api/kits/${kitId}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.kit_data) {
        setKit(data.kit_data);
        setSaveState("saved"); // regenerate persists server-side already
        toast.show(`${label} regenerated. Your edits were kept.`, "success");
      } else {
        toast.show(data?.error?.message ?? `Couldn't regenerate ${label.toLowerCase()} — please try again.`, "error");
      }
    } catch {
      toast.show("Network error while regenerating — please try again.", "error");
    } finally {
      setRegeneratingSection(null);
    }
  }

  const stats = useMemo(() => computeKitStats(kit), [kit]);
  const tabCounts: Partial<Record<Tab, number>> = {
    role: stats.requirements,
    questions: stats.questions,
    flashcards: stats.flashcards,
    schedule: kit.schedule.days.length,
  };

  return (
    <div className="animate-fade-up">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5 mb-6">
        <div className="min-w-0">
          <Link
            href="/dashboard"
            className="text-xs font-mono text-ink-500 hover:text-ink-950 inline-block mb-2"
          >
            ← Your kits
          </Link>
          <h1 className="font-sans text-2xl md:text-3xl font-semibold tracking-tight text-ink-950">{kit.role.title}</h1>
          <p className="text-sm text-ink-600 font-serif mt-0.5">
            {kit.source.company}
            {kit.role.seniority ? ` · ${kit.role.seniority}` : ""}
            {kit.source.location ? ` · ${kit.source.location}` : ""}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
            <ApplicationControl kitId={kitId} initial={initialApplication} />
            <InterviewDateControl
              kitId={kitId}
              date={interviewDate}
              totalDays={kit.schedule.days.length}
              onChange={setInterviewDate}
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row gap-3 sm:items-center lg:items-end xl:items-center shrink-0">
          <div className="bg-surface border border-ink-200 rounded px-3 py-2 w-full sm:w-64 space-y-1">
            <div className="flex items-baseline justify-between">
              <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">Readiness</span>
              <span className="font-sans font-semibold text-ink-950 tabular-nums">{stats.readinessPct}%</span>
            </div>
            <Meter label="coverage" value={stats.coveragePct} />
            <Meter label="practiced" value={stats.reviewedPct} />
            {gapAnalysis?.fit_score != null && (
              <button
                type="button"
                onClick={() => setActiveTab("fit")}
                className="block w-full text-left hover:opacity-80"
                title="Resume fit — open the Your fit tab"
              >
                <Meter label="resume fit" value={gapAnalysis.fit_score} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <SaveIndicator state={saveState} onRetry={() => persist(kit)} />
            <Link href={`/kits/${kitId}/mock`} className={buttonClass("secondary", "md")}>
              Mock interview
            </Link>
            <Link href={`/kits/${kitId}/practice`} className={buttonClass("primary", "md")}>
              Practice mode →
            </Link>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 border-b border-ink-200 overflow-x-auto -mx-4 px-4 md:mx-0 md:px-0" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`text-sm font-sans px-3 py-2 -mb-px border-b-2 transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? "border-accent text-ink-950 font-medium"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {tab.label}
            {tabCounts[tab.id] !== undefined && (
              <span className={`ml-1.5 text-xs font-mono ${activeTab === tab.id ? "text-ink-600" : "text-ink-400"}`}>
                {tabCounts[tab.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      <div key={activeTab} className="animate-fade-up">
        {activeTab === "brief" && (
          <div>
            <SectionToolbar>
              <RegenerateButton
                busy={regeneratingSection === "company_brief"}
                onClick={() => handleRegenerate("company_brief")}
                label="Regenerate brief"
              />
            </SectionToolbar>
            <Panel className="p-5 space-y-5">
              <div>
                <label htmlFor="brief-summary" className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                  Summary
                </label>
                <AutoTextarea
                  id="brief-summary"
                  value={kit.company_brief.summary}
                  onChange={(e) => setKit(updateCompanyBrief(kit, { summary: e.target.value }))}
                  className="w-full font-serif text-[15px] leading-relaxed text-ink-950 border border-ink-200 rounded p-3 resize-none hover:border-ink-300 focus-visible:border-accent focus-visible:outline-none transition-colors"
                  minRows={4}
                />
              </div>
              <div>
                <label htmlFor="brief-what" className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                  What they do
                </label>
                <AutoTextarea
                  id="brief-what"
                  value={kit.company_brief.what_they_do}
                  onChange={(e) => setKit(updateCompanyBrief(kit, { what_they_do: e.target.value }))}
                  className="w-full font-serif text-[15px] leading-relaxed text-ink-950 border border-ink-200 rounded p-3 resize-none hover:border-ink-300 focus-visible:border-accent focus-visible:outline-none transition-colors"
                  minRows={4}
                />
              </div>
              {kit.company_brief.sources.length > 0 && (
                <div className="pt-4 border-t border-ink-100">
                  <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">
                    Sources · {kit.company_brief.sources.length}
                  </p>
                  <ul className="space-y-1">
                    {kit.company_brief.sources.map((s, i) => (
                      <li key={s} className="flex items-center gap-2 text-xs font-mono text-ink-500 min-w-0">
                        <span className="text-ink-400 tabular-nums">[{i + 1}]</span>
                        {/^https?:\/\//.test(s) ? (
                          <a
                            href={s}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate hover:text-ink-950 underline underline-offset-2 decoration-ink-200"
                          >
                            {s}
                          </a>
                        ) : (
                          <span className="truncate">{s}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          </div>
        )}

        {activeTab === "role" && <RoleRequirementsView kit={kit} />}

        {activeTab === "fit" && (
          <FitPanel kitId={kitId} kit={kit} analysis={gapAnalysis} onAnalysisChange={setGapAnalysis} />
        )}

        {activeTab === "questions" && (
          <QuestionsPanel
            kit={kit}
            onChange={setKit}
            onRegenerate={handleRegenerate}
            regeneratingSection={regeneratingSection}
            kitId={kitId}
          />
        )}

        {activeTab === "stories" && <StoriesPanel kit={kit} />}

        {activeTab === "mock" && <MockPanel kit={kit} kitId={kitId} />}

        {activeTab === "flashcards" && <FlashcardsPanel kit={kit} onChange={setKit} kitId={kitId} />}

        {activeTab === "schedule" && (
          <div>
            <SectionToolbar
              left={
                <DaysEditor
                  days={days}
                  busy={rescheduling}
                  onApply={handleReschedule}
                />
              }
            >
              <RegenerateButton
                busy={regeneratingSection === "schedule"}
                onClick={() => handleRegenerate("schedule")}
                label="Regenerate schedule"
              />
            </SectionToolbar>
            <ScheduleView kit={kit} kitId={kitId} todayDay={todayPlanDay} />
          </div>
        )}
      </div>
    </div>
  );
}

function SectionToolbar({ children, left }: { children: React.ReactNode; left?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-3 min-h-[34px]">
      <div>{left}</div>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

function SaveIndicator({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  if (state === "idle") {
    return <span className="text-xs font-mono text-ink-400">All changes saved</span>;
  }
  if (state === "error") {
    return (
      <span className="text-xs font-mono text-ink-950 flex items-center gap-2" role="alert">
        ✕ Couldn&apos;t save
        <button type="button" onClick={onRetry} className="underline underline-offset-2 font-sans font-medium">
          Retry
        </button>
      </span>
    );
  }
  return (
    <span className="text-xs font-mono text-ink-500 flex items-center gap-1.5" aria-live="polite">
      {state === "saving" ? <Spinner className="w-3 h-3" /> : <span aria-hidden>✓</span>}
      {state === "saving" ? "Saving…" : "Saved"}
    </span>
  );
}

const DAY_PRESETS = [3, 5, 7, 14, 30];

function DaysEditor({ days, busy, onApply }: { days: number; busy: boolean; onApply: (d: number) => void }) {
  const [value, setValue] = useState(days);
  const changed = value !== days;

  return (
    <form
      className="flex items-center gap-2 flex-wrap"
      onSubmit={(e) => { e.preventDefault(); if (changed && !busy) onApply(value); }}
    >
      <label htmlFor="reschedule-days" className="text-xs font-mono text-ink-500 shrink-0">
        Days:
      </label>
      <input
        id="reschedule-days"
        type="number"
        min={1}
        max={90}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        className="w-16 text-xs font-mono border border-ink-300 rounded-sm px-2 py-1 focus:outline-none focus:border-accent"
      />
      <div className="flex gap-1">
        {DAY_PRESETS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setValue(d)}
            className={`text-xs font-mono px-1.5 py-0.5 rounded-sm border transition-colors ${
              value === d
                ? "bg-accent text-accent-fg border-accent"
                : "border-ink-300 text-ink-500 hover:border-ink-400 hover:text-ink-950"
            }`}
          >
            {d}d
          </button>
        ))}
      </div>
      {changed && (
        <button
          type="submit"
          disabled={busy}
          className="flex items-center gap-1 text-xs font-sans font-medium border border-accent text-accent rounded-sm px-2 py-1 hover:bg-accent hover:text-accent-fg transition-colors disabled:opacity-50"
        >
          {busy ? <Spinner className="w-3 h-3" /> : null}
          {busy ? "Applying…" : "Apply"}
        </button>
      )}
    </form>
  );
}
