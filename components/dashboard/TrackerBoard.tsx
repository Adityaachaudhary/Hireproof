"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { StatusPill } from "@/components/StatusPill";
import { Spinner } from "@/components/ui/Button";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import { useToast } from "@/components/ui/Toast";
import { StageSelect } from "@/components/application/StageSelect";
import { useToday } from "@/components/practice/InterviewDate";
import { daysBetween } from "@/lib/practice/dates";
import { saveApplication } from "@/lib/application/client";
import { daysSince, summarizePipeline } from "@/lib/application/tracker";
import {
  CLOSED_STAGES,
  MAX_NOTES_CHARS,
  OPEN_STAGES,
  STAGE_GLYPH,
  STAGE_LABEL,
  type ApplicationInfo,
  type ApplicationPatch,
  type Stage,
} from "@/types/application";
import type { DashboardKit } from "@/components/dashboard/DashboardList";
import { cn } from "@/lib/utils/cn";

type Column = { id: Stage | "closed"; label: string; glyph: string; stages: readonly Stage[] };

const COLUMNS: Column[] = [
  ...OPEN_STAGES.map((s) => ({ id: s, label: STAGE_LABEL[s], glyph: STAGE_GLYPH[s], stages: [s] as const })),
  { id: "closed", label: "Closed", glyph: "✕", stages: CLOSED_STAGES },
];

/** Dropping a card on the Closed column marks it rejected (changeable from the card). */
function dropStage(column: Column): Stage {
  return column.id === "closed" ? "rejected" : column.id;
}

/**
 * Application tracker: one card per kit, one column per stage. Move cards by
 * dragging (desktop) or with the stage menu on each card (keyboard / touch).
 * Every change is one small PATCH; no AI calls.
 */
export function TrackerBoard({
  initialKits,
  now,
  configured,
}: {
  initialKits: DashboardKit[];
  now: string;
  configured: boolean;
}) {
  const toast = useToast();
  const [kits, setKits] = useState(initialKits);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<string | null>(null);

  useEffect(() => setKits(initialKits), [initialKits]);

  // While any kit is still generating, quietly refresh so its status updates.
  const router = useRouter();
  const anyInProgress = kits.some((k) => k.status !== "ready" && k.status !== "failed");
  useEffect(() => {
    if (!anyInProgress) return;
    const t = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(t);
  }, [anyInProgress, router]);

  const nowDate = useMemo(() => new Date(now), [now]);
  const summary = useMemo(() => summarizePipeline(kits.map((k) => k.application)), [kits]);

  async function update(kitId: string, patch: ApplicationPatch) {
    const before = kits.find((k) => k.id === kitId)?.application;
    if (!before) return;
    if (patch.stage !== undefined && patch.stage === before.stage && patch.notes === undefined && patch.applied_on === undefined) return;

    // Optimistic: move the card now, roll back if the save fails.
    if (patch.stage) setApp(kitId, { ...before, stage: patch.stage, stage_changed_at: new Date().toISOString() });
    setSavingId(kitId);
    try {
      const saved = await saveApplication(kitId, patch);
      setApp(kitId, saved);
      if (patch.stage) toast.show(`Moved to ${STAGE_LABEL[patch.stage]}.`, "success");
      else toast.show("Saved.", "success");
    } catch (e) {
      setApp(kitId, before);
      toast.show((e as Error).message, "error");
    } finally {
      setSavingId(null);
    }
  }

  function setApp(kitId: string, application: ApplicationInfo) {
    setKits((list) => list.map((k) => (k.id === kitId ? { ...k, application } : k)));
  }

  if (!configured) {
    return (
      <div className="border border-dashed border-ink-300 rounded p-8 text-center text-sm text-ink-600 font-serif">
        The application tracker isn&apos;t set up yet — apply{" "}
        <code className="font-mono text-xs">supabase/migrations/0007_application_tracker.sql</code> to your Supabase
        project.
      </div>
    );
  }

  return (
    <div>
      <PipelineStrip summary={summary} />

      <p className="text-xs text-ink-500 font-serif mb-3">
        Drag a card to another column, or change its stage from the menu on the card.
      </p>

      <div className="-mx-4 px-4 md:mx-0 md:px-0 overflow-x-auto pb-2">
        <div className="grid grid-flow-col auto-cols-[minmax(15rem,1fr)] gap-3 min-w-max xl:min-w-0">
          {COLUMNS.map((col) => {
            const cards = kits.filter((k) => col.stages.includes(k.application.stage));
            const isOver = overColumn === col.id && dragId !== null;
            return (
              <section
                key={col.id}
                aria-label={`${col.label} column`}
                onDragOver={(e) => {
                  if (!dragId) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (overColumn !== col.id) setOverColumn(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverColumn(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain") || dragId;
                  setOverColumn(null);
                  setDragId(null);
                  const kit = kits.find((k) => k.id === id);
                  if (!kit || col.stages.includes(kit.application.stage)) return;
                  void update(kit.id, { stage: dropStage(col) });
                }}
                className={cn(
                  "rounded border bg-ink-100/60 p-2 flex flex-col min-h-[12rem] transition-colors",
                  isOver ? "border-accent border-dashed bg-accent-soft" : "border-ink-200"
                )}
              >
                <header className="flex items-center justify-between px-1.5 pt-1 pb-2">
                  <h3 className="text-xs font-sans font-semibold text-ink-700 uppercase tracking-widest flex items-center gap-1.5">
                    <span aria-hidden className="text-ink-500">{col.glyph}</span>
                    {col.label}
                  </h3>
                  <span className="text-xs font-mono text-ink-500 tabular-nums">{cards.length}</span>
                </header>

                <ul className="space-y-2 flex-1">
                  {cards.map((kit) => (
                    <TrackerCard
                      key={kit.id}
                      kit={kit}
                      now={nowDate}
                      saving={savingId === kit.id}
                      open={openId === kit.id}
                      dragging={dragId === kit.id}
                      onToggle={() => setOpenId((id) => (id === kit.id ? null : kit.id))}
                      onDragStart={(e) => {
                        e.dataTransfer.setData("text/plain", kit.id);
                        e.dataTransfer.effectAllowed = "move";
                        setDragId(kit.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverColumn(null);
                      }}
                      onUpdate={(patch) => update(kit.id, patch)}
                    />
                  ))}
                  {cards.length === 0 && (
                    <li className="text-xs text-ink-400 font-serif text-center py-6 border border-dashed border-ink-200 rounded">
                      {col.id === "closed" ? "Nothing closed" : "Drop a card here"}
                    </li>
                  )}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PipelineStrip({ summary }: { summary: ReturnType<typeof summarizePipeline> }) {
  const cells = [
    { label: "Active", value: String(summary.active) },
    { label: "Applied", value: String(summary.applied) },
    { label: "Interviewing", value: String(summary.interviewing) },
    { label: "Offers", value: String(summary.offers) },
    { label: "Response rate", value: summary.responseRate === null ? "—" : `${summary.responseRate}%` },
  ];
  return (
    <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-ink-200 border border-ink-200 rounded overflow-hidden mb-4">
      {cells.map((c) => (
        <div key={c.label} className="bg-surface px-4 py-3">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">{c.label}</p>
          <p className="font-sans text-2xl font-semibold text-ink-950 tabular-nums mt-0.5">{c.value}</p>
        </div>
      ))}
    </div>
  );
}

function TrackerCard({
  kit,
  now,
  saving,
  open,
  dragging,
  onToggle,
  onDragStart,
  onDragEnd,
  onUpdate,
}: {
  kit: DashboardKit;
  now: Date;
  saving: boolean;
  open: boolean;
  dragging: boolean;
  onToggle: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  onUpdate: (patch: ApplicationPatch) => void;
}) {
  const app = kit.application;
  const today = useToday();
  const inStage = daysSince(app.stage_changed_at, now);
  const interviewIn = today && kit.interview_date ? daysBetween(today, kit.interview_date) : null;

  return (
    <li
      draggable={!open && !saving}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className={cn(
        "bg-surface border border-ink-200 rounded hover:border-ink-400 transition-colors",
        !open && "cursor-grab active:cursor-grabbing",
        dragging && "opacity-40"
      )}
    >
      <Link href={`/kits/${kit.id}`} draggable={false} className="block p-3 pb-2">
        <div className="flex items-start gap-2.5">
          <span className="w-7 h-7 shrink-0 border border-ink-300 rounded-sm flex items-center justify-center font-sans font-semibold text-xs text-ink-950 bg-paper">
            {(kit.company ?? kit.title ?? "?").charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-sans text-sm font-semibold text-ink-950 leading-snug line-clamp-2">
              {kit.role ?? kit.title ?? "Untitled kit"}
            </p>
            <p className="text-xs text-ink-500 font-serif truncate">{kit.company ?? "—"}</p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-ink-500">
          {kit.status !== "ready" && <StatusPill status={kit.status} />}
          {kit.status === "ready" && kit.stats && <span>{kit.stats.readinessPct}% ready</span>}
          {interviewIn !== null && interviewIn >= 0 && (
            <span className="text-ink-950 font-medium">
              {interviewIn === 0 ? "interview today" : `interview in ${interviewIn}d`}
            </span>
          )}
          {app.applied_on && <span>applied {formatDay(app.applied_on)}</span>}
          {inStage !== null && <span title="Time in this stage">{inStage}d here</span>}
        </div>
        {app.notes && !open && <p className="mt-1.5 text-xs text-ink-600 font-serif line-clamp-2">{app.notes}</p>}
      </Link>

      <div className="px-3 pb-2.5 flex items-center gap-2">
        <StageSelect value={app.stage} disabled={saving} onChange={(stage) => onUpdate({ stage })} className="flex-1 min-w-0" />
        {saving ? (
          <Spinner className="w-3.5 h-3.5" />
        ) : (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className="text-xs font-sans text-ink-500 hover:text-ink-950 px-1.5 py-1 rounded hover:bg-ink-100"
          >
            {open ? "Close" : "Notes"}
          </button>
        )}
      </div>

      {open && <CardDetails app={app} saving={saving} onSave={onUpdate} />}
    </li>
  );
}

function CardDetails({
  app,
  saving,
  onSave,
}: {
  app: ApplicationInfo;
  saving: boolean;
  onSave: (patch: ApplicationPatch) => void;
}) {
  const [notes, setNotes] = useState(app.notes);
  const [appliedOn, setAppliedOn] = useState(app.applied_on ?? "");
  const dirty = notes.trim() !== app.notes || (appliedOn || null) !== app.applied_on;

  return (
    <div className="border-t border-ink-100 px-3 py-3 space-y-3 cursor-default">
      <div className="flex items-center gap-2">
        <label className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest w-16">Applied</label>
        <input
          type="date"
          value={appliedOn}
          onChange={(e) => setAppliedOn(e.target.value)}
          className="flex-1 bg-surface border border-ink-300 rounded px-2 py-1 text-xs font-mono text-ink-950 focus-visible:border-accent focus-visible:outline-none"
        />
      </div>
      <div>
        <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">
          Notes
        </label>
        <AutoTextarea
          value={notes}
          maxLength={MAX_NOTES_CHARS}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Recruiter name, salary range, next step…"
          minRows={3}
          className="w-full text-xs font-serif text-ink-950 border border-ink-200 rounded p-2 resize-none hover:border-ink-300 focus-visible:border-accent focus-visible:outline-none"
        />
      </div>
      {app.history.length > 0 && <History history={app.history} />}
      <button
        type="button"
        disabled={!dirty || saving}
        onClick={() => onSave({ notes, applied_on: appliedOn || null })}
        className="w-full text-xs font-sans font-medium bg-accent text-accent-fg rounded py-1.5 hover:bg-accent-hover disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Save
      </button>
    </div>
  );
}

function History({ history }: { history: ApplicationInfo["history"] }) {
  return (
    <div>
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Timeline</p>
      <ol className="space-y-0.5">
        {[...history].reverse().slice(0, 6).map((h) => (
          <li key={`${h.stage}-${h.at}`} className="flex items-center gap-2 text-[11px] font-mono text-ink-600">
            <span aria-hidden>{STAGE_GLYPH[h.stage]}</span>
            <span className="flex-1">{STAGE_LABEL[h.stage]}</span>
            <span className="text-ink-400">{new Date(h.at).toLocaleDateString()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function formatDay(day: string): string {
  const d = new Date(`${day}T00:00:00`);
  return Number.isNaN(d.getTime()) ? day : d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
