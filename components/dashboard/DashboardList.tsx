"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { StatusPill } from "@/components/StatusPill";
import { Meter } from "@/components/ui/Panel";
import { Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import type { KitStats } from "@/lib/ui/kitStats";
import type { ApplicationInfo } from "@/types/application";
import { StageBadge } from "@/components/application/StageSelect";

type KitStatus = "pending" | "researching" | "generating" | "ready" | "failed";

export interface DashboardKit {
  id: string;
  title: string | null;
  status: KitStatus;
  progress_step: string | null;
  input_days: number;
  created_at: string;
  company: string | null;
  role: string | null;
  stats: KitStats | null;
  /** Application tracker fields (kits.app_*); defaults until migration 0007 is applied. */
  application: ApplicationInfo;
  interview_date: string | null;
}

type Filter = "all" | "ready" | "in-progress" | "failed";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "ready", label: "Ready" },
  { id: "in-progress", label: "In progress" },
  { id: "failed", label: "Failed" },
];

const REFRESH_WHILE_GENERATING_MS = 5000;

function matchesFilter(kit: DashboardKit, filter: Filter) {
  if (filter === "all") return true;
  if (filter === "ready") return kit.status === "ready";
  if (filter === "failed") return kit.status === "failed";
  return kit.status !== "ready" && kit.status !== "failed";
}

export function DashboardList({
  initialKits,
  showStage = false,
}: {
  initialKits: DashboardKit[];
  showStage?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [kits, setKits] = useState(initialKits);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Keep local list in sync when the server component re-renders (router.refresh()).
  useEffect(() => setKits(initialKits), [initialKits]);

  // While any kit is still generating, quietly refresh so its status pill updates.
  const anyInProgress = kits.some((k) => k.status !== "ready" && k.status !== "failed");
  useEffect(() => {
    if (!anyInProgress) return;
    const t = setInterval(() => router.refresh(), REFRESH_WHILE_GENERATING_MS);
    return () => clearInterval(t);
  }, [anyInProgress, router]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return kits.filter((k) => {
      if (!matchesFilter(k, filter)) return false;
      if (!q) return true;
      return [k.title, k.company, k.role].some((s) => s?.toLowerCase().includes(q));
    });
  }, [kits, query, filter]);

  const totals = useMemo(() => {
    const ready = kits.filter((k) => k.status === "ready");
    return {
      total: kits.length,
      ready: ready.length,
      questions: ready.reduce((n, k) => n + (k.stats?.questions ?? 0), 0),
      flashcardsReviewed: ready.reduce((n, k) => n + (k.stats?.reviewed ?? 0), 0),
    };
  }, [kits]);

  async function handleDelete(id: string) {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/kits/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setKits((list) => list.filter((k) => k.id !== id));
      toast.show("Kit deleted.", "success");
      router.refresh();
    } catch {
      toast.show("Couldn't delete that kit — please try again.", "error");
    } finally {
      setDeletingId(null);
      setConfirmingId(null);
    }
  }

  return (
    <div>
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-ink-200 border border-ink-200 rounded overflow-hidden mb-6">
        {[
          { label: "Kits", value: totals.total },
          { label: "Ready", value: totals.ready },
          { label: "Questions", value: totals.questions },
          { label: "Cards reviewed", value: totals.flashcardsReviewed },
        ].map((s) => (
          <div key={s.label} className="bg-surface px-4 py-3">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">{s.label}</p>
            <p className="font-sans text-2xl font-semibold text-ink-950 tabular-nums mt-0.5">{s.value}</p>
          </div>
        ))}
      </div>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between mb-4">
        <div className="relative sm:w-72">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden
          >
            <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.3" />
            <path d="M9.5 9.5L13 13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by role or company…"
            aria-label="Search kits"
            className="w-full bg-surface border border-ink-300 rounded pl-8 pr-3 py-2 text-sm font-sans text-ink-950 placeholder:text-ink-400 focus-visible:border-accent focus-visible:outline-none"
          />
        </div>
        <div className="flex gap-1 p-1 bg-ink-100 rounded text-sm font-sans self-start">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1 rounded-sm transition-colors ${
                filter === f.id ? "bg-surface text-ink-950 font-medium shadow-sm" : "text-ink-500 hover:text-ink-800"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="border border-dashed border-ink-300 rounded p-10 text-center text-sm text-ink-500 font-serif">
          No kits match {query ? <>&ldquo;{query}&rdquo;</> : "this filter"}.
        </div>
      ) : (
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {visible.map((kit, i) => (
            <li
              key={kit.id}
              className="group relative bg-surface border border-ink-200 rounded hover:border-ink-400 transition-colors animate-fade-up"
              style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}
            >
              <Link href={`/kits/${kit.id}`} className="block p-4 pr-12">
                <div className="flex items-start gap-3">
                  <span className="w-9 h-9 shrink-0 border border-ink-300 rounded-sm flex items-center justify-center font-sans font-semibold text-sm text-ink-950 bg-paper">
                    {(kit.company ?? kit.title ?? "?").charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-sans text-sm font-semibold text-ink-950 truncate">
                      {kit.role ?? kit.title ?? "Untitled kit"}
                    </p>
                    <p className="text-xs text-ink-500 font-serif truncate">{kit.company ?? "—"}</p>
                  </div>
                  <StatusPill status={kit.status} />
                </div>

                {kit.status === "ready" && kit.stats ? (
                  <div className="mt-4 space-y-1.5">
                    <Meter label="coverage" value={kit.stats.coveragePct} />
                    <Meter label="practiced" value={kit.stats.reviewedPct} />
                  </div>
                ) : kit.status !== "failed" ? (
                  <p className="mt-4 text-xs font-mono text-ink-500 flex items-center gap-2">
                    <Spinner className="w-3 h-3" /> {kit.progress_step ?? "Queued…"}
                  </p>
                ) : (
                  <p className="mt-4 text-xs font-mono text-ink-500">Generation failed — open to retry.</p>
                )}

                <p className="mt-3 pt-3 border-t border-ink-100 text-[11px] text-ink-400 font-mono flex flex-wrap items-center gap-x-3 gap-y-1">
                  {showStage && <StageBadge stage={kit.application.stage} />}
                  <span>{kit.input_days} day{kit.input_days === 1 ? "" : "s"}</span>
                  {kit.stats && <span>{kit.stats.questions} questions</span>}
                  {kit.stats && <span>{kit.stats.flashcards} cards</span>}
                  <span className="ml-auto">{new Date(kit.created_at).toLocaleDateString()}</span>
                </p>
              </Link>

              {/* Delete — outside the link so clicking it never navigates */}
              <div className="absolute top-3 right-3">
                {confirmingId === kit.id ? (
                  <div className="flex items-center gap-1 bg-surface border border-danger/40 rounded px-1 py-0.5 shadow-pop">
                    <button
                      type="button"
                      onClick={() => handleDelete(kit.id)}
                      disabled={deletingId === kit.id}
                      className="text-xs font-sans font-medium text-danger px-1.5 py-0.5 hover:underline disabled:opacity-50"
                    >
                      {deletingId === kit.id ? "Deleting…" : "Delete"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className="text-xs font-sans text-ink-500 px-1.5 py-0.5 hover:text-ink-950"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${kit.role ?? kit.title ?? "kit"}`}
                    onClick={() => setConfirmingId(kit.id)}
                    className="flex w-7 h-7 rounded text-ink-400 hover:text-ink-950 hover:bg-ink-100 items-center justify-center sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                  >
                    <TrashIcon />
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
      <path d="M2.5 4h9M5.5 4V2.5h3V4M3.5 4l.6 7.5h5.8l.6-7.5" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
