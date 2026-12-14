"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Kit } from "@/types/kit";
import { StatusPill } from "@/components/StatusPill";
import { Panel } from "@/components/ui/Panel";
import { Button, Spinner, buttonClass } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { KitBuilder } from "@/components/builder/KitBuilder";
import { saveDraft } from "@/lib/ui/draft";
import { safeParseGapAnalysis } from "@/types/gap";
import { applicationFromRow } from "@/types/application";

type KitStatus = "pending" | "researching" | "generating" | "ready" | "failed";

export interface KitRow {
  id: string;
  title: string | null;
  status: KitStatus;
  progress_step: string | null;
  error_message: string | null;
  input_days: number;
  kit_data: Kit | null;
  input_jd?: string;
  input_company_url?: string;
  /** Resume fit analysis (kits.gap_analysis); absent until migration 0002 is applied. */
  gap_analysis?: unknown;
  /** Real interview date (kits.interview_date); absent until migration 0004 is applied. */
  interview_date?: string | null;
}

/**
 * The pipeline reports free-text progress steps (see lib/pipeline/orchestrator.ts).
 * We map them onto a fixed checklist by keyword so the user can see where
 * they are in the whole run, not just the current step.
 */
const STEPS: { label: string; match: string[] }[] = [
  { label: "Getting started", match: ["starting"] },
  { label: "Reading the job description", match: ["extracting requirements"] },
  { label: "Crawling the company site", match: ["crawling"] },
  { label: "Searching public interview discussion", match: ["public discussion", "searching"] },
  { label: "Writing the company brief", match: ["company brief"] },
  { label: "Generating interview questions", match: ["interview questions", "coverage"] },
  { label: "Building flashcards", match: ["flashcard"] },
  { label: "Allocating the study schedule", match: ["schedule"] },
];

function stepIndexFor(step: string | null): number {
  if (!step) return -1;
  const s = step.toLowerCase();
  return STEPS.findIndex((st) => st.match.some((m) => s.includes(m)));
}

export function KitView({ kitId, initial }: { kitId: string; initial: KitRow }) {
  const [row, setRow] = useState<KitRow>(initial);

  // Use SSE for live progress updates instead of polling every 2.5 s.
  // When the kit reaches a terminal state the server closes the stream;
  // we then fetch the full row once to get kit_data.
  useEffect(() => {
    if (row.status === "ready" || row.status === "failed") return;

    const es = new EventSource(`/api/kits/${kitId}/progress`);

    es.onmessage = async (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data as string) as {
          status?: string;
          progress_step?: string | null;
          error_message?: string | null;
          error?: string;
        };
        if (payload.error) { es.close(); return; }

        const status = payload.status as KitStatus;
        setRow((prev) => ({ ...prev, status, progress_step: payload.progress_step ?? null, error_message: payload.error_message ?? null }));

        if (status === "ready" || status === "failed") {
          es.close();
          // Fetch the full row so kit_data is available for KitBuilder.
          const res = await fetch(`/api/kits/${kitId}`);
          if (res.ok) {
            const data = await res.json() as { kit: KitRow };
            setRow(data.kit);
          }
        }
      } catch { /* malformed event — ignore */ }
    };

    es.onerror = () => es.close();

    return () => es.close();
  }, [kitId]);

  if (row.status === "ready" && row.kit_data) {
    return (
      <KitBuilder
        kitId={kitId}
        initialKit={row.kit_data}
        days={row.input_days}
        initialGapAnalysis={safeParseGapAnalysis(row.gap_analysis)}
        initialInterviewDate={row.interview_date ?? null}
        initialApplication={applicationFromRow(row as unknown as Record<string, unknown>)}
      />
    );
  }

  if (row.status === "failed") {
    return <FailedView row={row} />;
  }

  return <ProgressView row={row} />;
}

function ProgressView({ row }: { row: KitRow }) {
  // Never let the checklist move backwards if a step string is unrecognised.
  const idx = stepIndexFor(row.progress_step);
  const [furthest, setFurthest] = useState(idx);
  useEffect(() => {
    setFurthest((f) => Math.max(f, idx));
  }, [idx]);
  const current = Math.max(furthest, idx, 0);

  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const pct = Math.round(((current + 0.5) / STEPS.length) * 100);
  const isCoveragePass = row.progress_step?.toLowerCase().includes("coverage");

  return (
    <div className="max-w-2xl animate-fade-up">
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">Building your kit</p>
      <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950 mb-1">
        {row.title ?? "Generating your kit…"}
      </h1>
      <p className="text-sm text-ink-600 font-serif mb-6">
        Research and generation run in several steps — this usually takes a minute or two. You can leave this page; the
        kit keeps building and will be on your dashboard.
      </p>

      <Panel className="overflow-hidden">
        <div className="px-5 py-4 border-b border-ink-200 flex items-center justify-between gap-3">
          <StatusPill status={row.status} />
          <span className="text-xs font-mono text-ink-500 tabular-nums">
            {Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, "0")} elapsed
          </span>
        </div>

        <div className="h-1 bg-ink-100">
          <div className="h-full bg-ink-950 transition-[width] duration-700 ease-out" style={{ width: `${pct}%` }} />
        </div>

        <ol className="px-5 py-4 space-y-0.5">
          {STEPS.map((step, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li
                key={step.label}
                className={`flex items-center gap-3 py-1.5 text-sm font-sans transition-colors ${
                  done ? "text-ink-500" : active ? "text-ink-950 font-medium" : "text-ink-300"
                }`}
              >
                <span
                  className={`w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[10px] border ${
                    done
                      ? "bg-ink-950 border-ink-950 text-paper"
                      : active
                      ? "border-ink-950 text-ink-950"
                      : "border-ink-200"
                  }`}
                  aria-hidden
                >
                  {done ? "✓" : active ? <Spinner className="w-2.5 h-2.5 border" /> : ""}
                </span>
                <span className={done ? "line-through decoration-ink-300" : ""}>{step.label}</span>
                {active && isCoveragePass && (
                  <span className="text-xs font-mono text-ink-500 ml-auto">{row.progress_step}</span>
                )}
                <span className="sr-only">{done ? "(done)" : active ? "(in progress)" : "(pending)"}</span>
              </li>
            );
          })}
        </ol>
      </Panel>

      <div className="mt-4">
        <Link href="/dashboard" className="text-sm font-sans text-ink-600 hover:text-ink-950 underline underline-offset-2">
          ← Back to your kits
        </Link>
      </div>
    </div>
  );
}

function FailedView({ row }: { row: KitRow }) {
  const router = useRouter();
  const toast = useToast();
  const [retrying, setRetrying] = useState(false);
  const canRetry = Boolean(row.input_jd && row.input_company_url);

  /**
   * Retry with the original inputs. A failed kit shares its dedupe hash with
   * any resubmission of the same inputs, so we remove the failed record first
   * and then create a fresh one through the normal create endpoint.
   */
  async function handleRetry() {
    if (!row.input_jd || !row.input_company_url) return;
    const draft = { jd: row.input_jd, company_url: row.input_company_url, days: row.input_days };
    setRetrying(true);
    try {
      const del = await fetch(`/api/kits/${row.id}`, { method: "DELETE" });
      if (!del.ok) throw new Error("delete");

      const res = await fetch("/api/kits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cases: [draft] }),
      });
      const data = await res.json().catch(() => null);
      const created = data?.results?.find((r: { id: string }) => r.id);
      if (!res.ok || !created) throw new Error("create");

      toast.show("Retrying — a fresh kit is being generated.", "success");
      router.replace(`/kits/${created.id}`);
    } catch (err) {
      if (err instanceof Error && err.message === "create") {
        // The old record is gone; don't lose the user's inputs.
        saveDraft(draft);
        toast.show("Couldn't restart generation. Your inputs were kept — submit them again.", "error");
        router.push("/kits/new");
      } else {
        toast.show("Couldn't retry right now — please try again.", "error");
      }
      setRetrying(false);
    }
  }

  function handleEditInputs() {
    if (row.input_jd && row.input_company_url) {
      saveDraft({ jd: row.input_jd, company_url: row.input_company_url, days: row.input_days });
    }
    router.push("/kits/new");
  }

  return (
    <div className="max-w-2xl animate-fade-up">
      <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950 mb-4">
        {row.title ?? "Kit generation failed"}
      </h1>
      <Panel className="p-6 border-ink-950 border-dashed">
        <div className="flex items-center gap-3 mb-3">
          <StatusPill status="failed" />
          <span className="text-sm font-mono text-ink-600">Generation stopped</span>
        </div>
        <p className="text-sm text-ink-800 font-serif leading-relaxed mb-2">
          {row.error_message ?? "An unknown error occurred while generating this kit."}
        </p>
        <p className="text-xs text-ink-500 font-serif mb-5">
          This is often temporary (rate limits, a slow company site). Retrying uses the same job description, URL and
          number of days.
        </p>
        <div className="flex flex-wrap gap-2">
          {canRetry && (
            <Button onClick={handleRetry} disabled={retrying}>
              {retrying && <Spinner />}
              {retrying ? "Retrying…" : "Retry generation"}
            </Button>
          )}
          {canRetry ? (
            <Button variant="secondary" onClick={handleEditInputs} disabled={retrying}>
              Edit inputs
            </Button>
          ) : (
            <Link href="/kits/new" className={buttonClass("secondary")}>
              Try a new kit
            </Link>
          )}
        </div>
      </Panel>
    </div>
  );
}
