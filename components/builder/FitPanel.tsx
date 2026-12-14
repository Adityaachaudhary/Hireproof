"use client";

import { useEffect, useMemo, useState } from "react";
import type { Kit, Requirement } from "@/types/kit";
import type { FitMatch, GapAnalysis, RequirementFit, ResumeSummary } from "@/types/gap";
import { Panel, PriorityTag, CategoryTag, IdTag, Meter } from "@/components/ui/Panel";
import { Button, Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ResumePicker } from "@/components/fit/ResumePicker";
import { countByMatch, fingerprintRequirements } from "@/lib/gap/score";

const MATCH_META: Record<FitMatch, { glyph: string; label: string; badge: string }> = {
  strong: { glyph: "●", label: "Strong", badge: "bg-success-soft text-success border-success/30" },
  partial: { glyph: "◐", label: "Partial", badge: "bg-warning-soft text-warning border-warning/30" },
  missing: { glyph: "○", label: "Missing", badge: "bg-danger-soft text-danger border-danger/30 border-dashed" },
  unassessed: { glyph: "?", label: "Not assessed", badge: "bg-ink-100 text-ink-600 border-ink-200" },
};

type Filter = "all" | FitMatch;

export function FitPanel({
  kitId,
  kit,
  analysis,
  onAnalysisChange,
}: {
  kitId: string;
  kit: Kit;
  analysis: GapAnalysis | null;
  onAnalysisChange: (analysis: GapAnalysis | null) => void;
}) {
  const toast = useToast();
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(analysis?.resume_id ?? null);
  const [running, setRunning] = useState(false);
  const [showPicker, setShowPicker] = useState(!analysis);
  const [filter, setFilter] = useState<Filter>("all");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/resumes");
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setLoadError(data?.error?.message ?? "Couldn't load your resumes.");
          setResumes([]);
          return;
        }
        const list = (data?.resumes ?? []) as ResumeSummary[];
        setResumes(list);
        setSelectedId((cur) => (cur && list.some((r) => r.id === cur) ? cur : list[0]?.id ?? null));
      } catch {
        if (!cancelled) {
          setLoadError("Couldn't load your resumes.");
          setResumes([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function runAnalysis() {
    if (!selectedId) return;
    setRunning(true);
    try {
      const res = await fetch(`/api/kits/${kitId}/gap-analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_id: selectedId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.gap_analysis) {
        toast.show(data?.error?.message ?? "Couldn't analyse your fit — please try again.", "error");
        return;
      }
      const next = data.gap_analysis as GapAnalysis;
      onAnalysisChange(next);
      setShowPicker(false);
      setFilter("all");
      toast.show(next.ai_error ? "Analysis done (rules only — AI step unavailable)." : "Fit analysis complete.", next.ai_error ? "info" : "success");
    } catch {
      toast.show("Network error — please try again.", "error");
    } finally {
      setRunning(false);
    }
  }

  const isStale = useMemo(
    () => (analysis ? analysis.requirements_fingerprint !== fingerprintRequirements(kit.role.requirements) : false),
    [analysis, kit.role.requirements]
  );

  return (
    <div className="space-y-4">
      {(showPicker || !analysis) && (
        <Panel className="p-5">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">
                Resume fit
              </p>
              <h2 className="font-sans text-lg font-semibold text-ink-950">How well does your resume match this role?</h2>
              <p className="text-sm font-serif text-ink-600 mt-1 max-w-xl">
                Each requirement gets marked strong, partial or missing, with the line from your resume that backs it
                up. Your prep can then focus on the gaps.
              </p>
            </div>
            {analysis && (
              <Button size="sm" variant="ghost" onClick={() => setShowPicker(false)}>
                Close
              </Button>
            )}
          </div>

          {resumes === null ? (
            <p className="text-sm font-mono text-ink-500 flex items-center gap-2">
              <Spinner className="w-3 h-3" /> Loading your resumes…
            </p>
          ) : loadError ? (
            <p className="text-sm font-sans text-danger bg-danger-soft border border-danger/25 rounded px-3 py-2">{loadError}</p>
          ) : (
            <>
              <ResumePicker
                resumes={resumes}
                selectedId={selectedId}
                onSelect={setSelectedId}
                onAdded={(r) => {
                  setResumes((list) => [r, ...(list ?? [])]);
                  setSelectedId(r.id);
                }}
                onDeleted={(id) => {
                  const next = (resumes ?? []).filter((r) => r.id !== id);
                  setResumes(next);
                  setSelectedId((cur) => (cur === id ? next[0]?.id ?? null : cur));
                }}
              />
              <div className="mt-5 pt-4 border-t border-ink-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs font-serif text-ink-500 max-w-md">
                  Your resume text is stored privately on your account and sent to our AI provider (Groq) only to run
                  this analysis. Only the text is kept, never the file.
                </p>
                <Button onClick={runAnalysis} disabled={!selectedId || running}>
                  {running && <Spinner />}
                  {running ? "Analysing…" : analysis ? "Re-run analysis" : "Analyse my fit"}
                </Button>
              </div>
            </>
          )}
        </Panel>
      )}

      {analysis && (
        <AnalysisView
          analysis={analysis}
          requirements={kit.role.requirements}
          isStale={isStale}
          running={running}
          filter={filter}
          onFilter={setFilter}
          onRerun={runAnalysis}
          onChangeResume={() => setShowPicker(true)}
          canRerun={Boolean(selectedId)}
          pickerOpen={showPicker}
        />
      )}
    </div>
  );
}

function AnalysisView({
  analysis,
  requirements,
  isStale,
  running,
  filter,
  onFilter,
  onRerun,
  onChangeResume,
  canRerun,
  pickerOpen,
}: {
  analysis: GapAnalysis;
  requirements: Requirement[];
  isStale: boolean;
  running: boolean;
  filter: Filter;
  onFilter: (f: Filter) => void;
  onRerun: () => void;
  onChangeResume: () => void;
  canRerun: boolean;
  pickerOpen: boolean;
}) {
  const reqById = new Map(requirements.map((r) => [r.id, r]));
  const items = analysis.items.filter((i) => reqById.has(i.requirement_id));
  const counts = countByMatch(items);
  const mustGaps = items.filter(
    (i) => reqById.get(i.requirement_id)?.priority === "must" && (i.match === "missing" || i.match === "partial")
  );
  const visible = filter === "all" ? items : items.filter((i) => i.match === filter);

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Summary */}
      <Panel className="p-5">
        <div className="flex flex-col md:flex-row md:items-center gap-5">
          <div className="shrink-0">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">Fit score</p>
            <p className="font-sans text-4xl font-semibold text-ink-950 tabular-nums leading-tight">
              {analysis.fit_score === null ? "—" : `${analysis.fit_score}%`}
            </p>
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            {analysis.fit_score !== null && <Meter value={analysis.fit_score} />}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-ink-600">
              {(["strong", "partial", "missing", "unassessed"] as const).map((m) =>
                counts[m] > 0 || m !== "unassessed" ? (
                  <span key={m}>
                    {MATCH_META[m].glyph} {counts[m]} {MATCH_META[m].label.toLowerCase()}
                  </span>
                ) : null
              )}
            </div>
            <p className="text-[11px] font-mono text-ink-400 truncate">
              vs “{analysis.resume_label}” · {new Date(analysis.analyzed_at).toLocaleString()} ·{" "}
              {analysis.ai_used ? "rules + AI" : "rules only"}
            </p>
          </div>
          <div className="flex gap-2 shrink-0">
            {!pickerOpen && (
              <Button size="sm" variant="secondary" onClick={onChangeResume}>
                Change resume
              </Button>
            )}
            <Button size="sm" variant="ghost" onClick={onRerun} disabled={running || !canRerun}>
              {running ? <Spinner className="w-3 h-3" /> : <span aria-hidden>↻</span>}
              {running ? "Analysing…" : "Re-run"}
            </Button>
          </div>
        </div>

        {isStale && (
          <p className="mt-4 text-sm font-sans text-warning bg-warning-soft border border-warning/30 rounded px-3 py-2">
            ! This kit&apos;s requirements changed since this analysis — re-run it for accurate results.
          </p>
        )}
        {analysis.ai_error && (
          <p className="mt-4 text-sm font-sans text-ink-800 bg-ink-100 border-l-2 border-warning rounded-r px-3 py-2">
            {analysis.ai_error}
          </p>
        )}
      </Panel>

      {/* Must-have gaps + talking points */}
      {(mustGaps.length > 0 || analysis.talking_points.length > 0) && (
        <div className="grid md:grid-cols-2 gap-4">
          {mustGaps.length > 0 && (
            <Panel className="p-5 border-danger/30">
              <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-3">
                Must-have gaps · {mustGaps.length}
              </p>
              <ul className="space-y-2.5">
                {mustGaps.map((g) => (
                  <li key={g.requirement_id} className="flex gap-2.5 text-sm">
                    <span className="font-mono text-ink-950 shrink-0" aria-label={MATCH_META[g.match].label}>
                      {MATCH_META[g.match].glyph}
                    </span>
                    <span className="font-serif text-ink-800">{reqById.get(g.requirement_id)?.text}</span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
          {analysis.talking_points.length > 0 && (
            <Panel className="p-5">
              <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-3">
                How to pitch yourself
              </p>
              <ol className="space-y-2.5">
                {analysis.talking_points.map((t, i) => (
                  <li key={i} className="flex gap-2.5 text-sm">
                    <span className="font-mono text-xs text-ink-400 mt-0.5 shrink-0">{String(i + 1).padStart(2, "0")}</span>
                    <span className="font-serif text-ink-800 leading-relaxed">{t}</span>
                  </li>
                ))}
              </ol>
            </Panel>
          )}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-1 p-1 bg-ink-100 rounded text-sm font-sans w-fit">
        {(["all", "strong", "partial", "missing", "unassessed"] as const).map((f) => {
          const n = f === "all" ? items.length : counts[f];
          if (f === "unassessed" && n === 0) return null;
          return (
            <button
              key={f}
              type="button"
              onClick={() => onFilter(f)}
              className={`px-3 py-1 rounded-sm transition-colors ${
                filter === f ? "bg-surface text-ink-950 font-medium shadow-sm" : "text-ink-500 hover:text-ink-800"
              }`}
            >
              {f === "all" ? "All" : MATCH_META[f].label}
              <span className="ml-1.5 text-xs font-mono text-ink-400">{n}</span>
            </button>
          );
        })}
      </div>

      {/* Per-requirement results */}
      <ul className="space-y-2">
        {visible.map((item) => {
          const req = reqById.get(item.requirement_id);
          return req ? <FitRow key={item.requirement_id} item={item} req={req} /> : null;
        })}
        {visible.length === 0 && (
          <li className="border border-dashed border-ink-300 rounded p-8 text-center text-sm font-serif text-ink-500">
            Nothing in this group.
          </li>
        )}
      </ul>
    </div>
  );
}

function FitRow({ item, req }: { item: RequirementFit; req: Requirement }) {
  const meta = MATCH_META[item.match];
  return (
    <li className="bg-surface border border-ink-200 rounded p-4">
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-sm border ${meta.badge}`}
        >
          <span aria-hidden>{meta.glyph}</span>
          {meta.label}
        </span>
        <IdTag id={req.id} />
        <PriorityTag priority={req.priority} />
        <CategoryTag category={req.kind} />
        <span className="ml-auto text-[10px] font-mono text-ink-400 uppercase tracking-wider" title="Who assessed this">
          {item.source === "ai" ? "AI" : "rules"}
        </span>
      </div>
      <p className="text-sm font-serif text-ink-950 mb-2">{req.text}</p>
      {item.evidence && (
        <blockquote className="text-sm font-serif italic text-ink-700 border-l-2 border-ink-300 pl-3 my-2">
          “{item.evidence}”
        </blockquote>
      )}
      <p className="text-xs font-sans text-ink-600 leading-relaxed">
        <span className="font-semibold text-ink-800">Tip:</span> {item.note}
      </p>
    </li>
  );
}
