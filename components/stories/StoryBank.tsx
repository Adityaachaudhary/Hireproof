"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/ui/Panel";
import { Button, Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { CompetencyChip, EMPTY_STORY, StoryEditor } from "@/components/stories/StoryEditor";
import {
  COMPETENCIES,
  MAX_STORIES_PER_USER,
  type Competency,
  type Story,
  type StoryDraft,
  type StoryInput,
} from "@/types/story";
import type { ResumeSummary } from "@/types/gap";

type Editing = { mode: "new"; initial: StoryInput } | { mode: "edit"; story: Story } | null;

async function readError(res: Response, fallback: string): Promise<string> {
  const data = await res.json().catch(() => null);
  return data?.error?.message ?? fallback;
}

export function StoryBank({ initialTheme }: { initialTheme?: Competency | null }) {
  const toast = useToast();
  const [stories, setStories] = useState<Story[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editing, setEditing] = useState<Editing>(
    initialTheme ? { mode: "new", initial: { ...EMPTY_STORY, competencies: [initialTheme] } } : null
  );
  const [saving, setSaving] = useState(false);
  const [showDrafts, setShowDrafts] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/stories");
        if (cancelled) return;
        if (!res.ok) {
          setLoadError(await readError(res, "Couldn't load your stories."));
          setStories([]);
          return;
        }
        const data = await res.json();
        if (!cancelled) setStories(data.stories as Story[]);
      } catch {
        if (!cancelled) {
          setLoadError("Couldn't load your stories.");
          setStories([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function create(input: StoryInput): Promise<boolean> {
    const res = await fetch("/api/stories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      toast.show(await readError(res, "Couldn't save your story."), "error");
      return false;
    }
    const { story } = (await res.json()) as { story: Story };
    setStories((cur) => [story, ...(cur ?? [])]);
    return true;
  }

  async function save(input: StoryInput) {
    if (!editing) return;
    setSaving(true);
    try {
      if (editing.mode === "new") {
        if (await create(input)) {
          setEditing(null);
          toast.show("Story saved.", "success");
        }
        return;
      }
      const res = await fetch(`/api/stories/${editing.story.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      if (!res.ok) {
        toast.show(await readError(res, "Couldn't save your story."), "error");
        return;
      }
      const { story } = (await res.json()) as { story: Story };
      setStories((cur) => [story, ...(cur ?? []).filter((s) => s.id !== story.id)]);
      setEditing(null);
      toast.show("Story updated.", "success");
    } catch {
      toast.show("Network error — please try again.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    const res = await fetch(`/api/stories/${id}`, { method: "DELETE" }).catch(() => null);
    if (!res?.ok) {
      toast.show("Couldn't delete that story.", "error");
      return;
    }
    setStories((cur) => (cur ?? []).filter((s) => s.id !== id));
    toast.show("Story deleted.", "info");
  }

  const count = stories?.length ?? 0;
  const atLimit = count >= MAX_STORIES_PER_USER;
  const coveredThemes = new Set((stories ?? []).flatMap((s) => s.competencies));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Story bank</h1>
          <p className="text-sm text-ink-600 font-serif mt-1 max-w-xl">
            Write your best career stories once, in STAR form. Every kit then shows which story answers which
            behavioural question, and which themes you still need a story for.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setShowDrafts((v) => !v)} disabled={atLimit}>
            {showDrafts ? "Hide resume drafts" : "Draft from my resume"}
          </Button>
          <Button onClick={() => setEditing({ mode: "new", initial: EMPTY_STORY })} disabled={atLimit || editing?.mode === "new"}>
            + New story
          </Button>
        </div>
      </div>

      {loadError && (
        <Panel className="p-4">
          <p className="text-sm font-sans text-danger bg-danger-soft border border-danger/25 rounded px-3 py-2">{loadError}</p>
        </Panel>
      )}

      {stories && stories.length > 0 && (
        <Panel className="p-4">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
              Themes covered {COMPETENCIES.filter((c) => coveredThemes.has(c)).length}/{COMPETENCIES.length}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {COMPETENCIES.map((c) => (
                <CompetencyChip key={c} competency={c} selected={coveredThemes.has(c)} muted />
              ))}
            </div>
          </div>
        </Panel>
      )}

      {showDrafts && (
        <ResumeDrafts
          onAccept={async (draft) => {
            const { source_quote: _q, ...rest } = draft;
            void _q;
            const ok = await create({ ...rest, source: "resume_draft" });
            if (ok) toast.show("Draft saved to your story bank — open it to polish.", "success");
            return ok;
          }}
        />
      )}

      {editing && (
        <Panel className="p-5">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-3">
            {editing.mode === "new" ? "New story" : "Edit story"}
          </p>
          <StoryEditor
            key={editing.mode === "edit" ? editing.story.id : "new"}
            initial={editing.mode === "edit" ? editing.story : editing.initial}
            saving={saving}
            onSave={save}
            onCancel={() => setEditing(null)}
          />
        </Panel>
      )}

      {stories === null ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton h-20 rounded" />
          ))}
        </div>
      ) : stories.length === 0 && !editing && !loadError ? (
        <EmptyState
          onNew={() => setEditing({ mode: "new", initial: EMPTY_STORY })}
          onDraft={() => setShowDrafts(true)}
        />
      ) : (
        <div className="space-y-3">
          {stories.map((s) => (
            <StoryCard
              key={s.id}
              story={s}
              onEdit={() => setEditing({ mode: "edit", story: s })}
              onDelete={() => remove(s.id)}
            />
          ))}
          {atLimit && (
            <p className="text-xs font-serif text-ink-500">
              You&apos;ve reached {MAX_STORIES_PER_USER} stories — delete one to add another.
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function StoryCard({ story, onEdit, onDelete }: { story: Story; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const missingResult = !story.result.trim();

  return (
    <Panel className="p-4">
      <div className="flex items-start justify-between gap-3">
        <button type="button" onClick={() => setOpen((v) => !v)} className="text-left min-w-0 flex-1" aria-expanded={open}>
          <p className="font-sans font-semibold text-ink-950">
            <span className="font-mono text-ink-400 mr-2">{open ? "▾" : "▸"}</span>
            {story.title}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-2">
            {story.competencies.map((c) => (
              <CompetencyChip key={c} competency={c} />
            ))}
            {story.competencies.length === 0 && (
              <span className="text-xs font-serif text-ink-500">No themes yet — add some so it gets matched.</span>
            )}
            {story.source === "resume_draft" && <span className="text-xs font-mono text-ink-500">◐ from resume</span>}
            {missingResult && <span className="text-xs font-mono text-ink-500">○ needs a result</span>}
          </div>
        </button>
        <div className="flex items-center gap-1 shrink-0">
          {confirming ? (
            <>
              <Button size="sm" variant="danger" onClick={onDelete}>
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Keep
              </Button>
            </>
          ) : (
            <>
              <Button size="sm" variant="ghost" onClick={onEdit}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(true)} aria-label={`Delete ${story.title}`}>
                ✕
              </Button>
            </>
          )}
        </div>
      </div>
      {open && <StarBody story={story} className="mt-4" />}
    </Panel>
  );
}

/** Read-only STAR view, shared with the kit's Stories tab. */
export function StarBody({
  story,
  className,
}: {
  story: Pick<Story, "situation" | "task" | "action" | "result">;
  className?: string;
}) {
  const parts = [
    ["S", "Situation", story.situation],
    ["T", "Task", story.task],
    ["A", "Action", story.action],
    ["R", "Result", story.result],
  ] as const;
  return (
    <dl className={`space-y-2.5 border-l-2 border-ink-200 pl-4 ${className ?? ""}`}>
      {parts.map(([letter, label, text]) => (
        <div key={letter}>
          <dt className="text-[11px] font-mono text-ink-500">
            {letter} · {label}
          </dt>
          <dd className="text-sm font-serif text-ink-800 leading-relaxed whitespace-pre-wrap">
            {text.trim() || <span className="text-ink-400 italic">Not written yet</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function EmptyState({ onNew, onDraft }: { onNew: () => void; onDraft: () => void }) {
  return (
    <div className="relative border border-dashed border-ink-300 rounded bg-surface overflow-hidden">
      <div className="absolute inset-0 bg-dots opacity-50" />
      <div className="relative px-6 py-14 text-center max-w-md mx-auto">
        <p className="font-sans text-lg font-semibold text-ink-950 mb-1">No stories yet</p>
        <p className="text-sm text-ink-600 font-serif mb-6 leading-relaxed">
          Six to ten good stories cover most behavioural interviews: a conflict, a failure, leading something, a hard
          problem, a tight deadline. Start from your resume, or write one yourself.
        </p>
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={onDraft}>
            Draft from my resume
          </Button>
          <Button onClick={onNew}>+ Write a story</Button>
        </div>
      </div>
    </div>
  );
}

function ResumeDrafts({ onAccept }: { onAccept: (draft: StoryDraft) => Promise<boolean> }) {
  const toast = useToast();
  const [resumes, setResumes] = useState<ResumeSummary[] | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [drafts, setDrafts] = useState<StoryDraft[] | null>(null);
  const [busyIndex, setBusyIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/resumes")
      .then((r) => (r.ok ? r.json() : { resumes: [] }))
      .then((d) => {
        if (cancelled) return;
        const list = (d.resumes ?? []) as ResumeSummary[];
        setResumes(list);
        setResumeId(list[0]?.id ?? null);
      })
      .catch(() => !cancelled && setResumes([]));
    return () => {
      cancelled = true;
    };
  }, []);

  async function draft() {
    if (!resumeId) return;
    setDrafting(true);
    setDrafts(null);
    try {
      const res = await fetch("/api/stories/drafts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resume_id: resumeId }),
      });
      if (!res.ok) {
        toast.show(await readError(res, "Couldn't draft stories — please try again."), "error");
        return;
      }
      setDrafts(((await res.json()).drafts ?? []) as StoryDraft[]);
    } catch {
      toast.show("Network error — please try again.", "error");
    } finally {
      setDrafting(false);
    }
  }

  async function accept(i: number) {
    const d = drafts?.[i];
    if (!d) return;
    setBusyIndex(i);
    const ok = await onAccept(d);
    setBusyIndex(null);
    if (ok) setDrafts((cur) => (cur ?? []).filter((_, j) => j !== i));
  }

  return (
    <Panel className="p-5 space-y-4">
      <div>
        <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Draft from resume</p>
        <p className="text-sm font-serif text-ink-600 max-w-xl">
          The AI picks up to 5 achievements from your resume and drafts them as STAR stories. Each draft is tied to a
          real line from your resume, and it never invents numbers — add your own results before an interview.
        </p>
      </div>

      {resumes === null ? (
        <div className="skeleton h-9 w-64 rounded" />
      ) : resumes.length === 0 ? (
        <p className="text-sm font-serif text-ink-600">
          No saved resumes yet. Add one from any kit&apos;s <span className="font-sans font-medium">Your fit</span> tab,
          then come back.
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={resumeId ?? ""}
            onChange={(e) => setResumeId(e.target.value)}
            className="bg-surface border border-ink-300 rounded px-3 py-2 text-sm font-sans text-ink-950 focus-visible:border-accent focus-visible:outline-none"
            aria-label="Resume to draft from"
          >
            {resumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
          <Button onClick={draft} disabled={drafting || !resumeId}>
            {drafting && <Spinner />}
            {drafting ? "Drafting…" : drafts ? "Draft again" : "Draft stories"}
          </Button>
        </div>
      )}

      {drafts && drafts.length === 0 && (
        <p className="text-sm font-serif text-ink-600">All drafts handled. Draft again for more.</p>
      )}

      {drafts && drafts.length > 0 && (
        <div className="space-y-3">
          {drafts.map((d, i) => (
            <div key={`${d.source_quote}-${i}`} className="border border-ink-200 rounded p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-sans font-semibold text-ink-950">{d.title}</p>
                  <div className="flex flex-wrap gap-1.5 mt-1.5">
                    {d.competencies.map((c) => (
                      <CompetencyChip key={c} competency={c} />
                    ))}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button size="sm" onClick={() => accept(i)} disabled={busyIndex !== null}>
                    {busyIndex === i && <Spinner />}
                    Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDrafts((cur) => (cur ?? []).filter((_, j) => j !== i))}>
                    Discard
                  </Button>
                </div>
              </div>
              <blockquote className="mt-3 text-xs font-mono text-ink-500 border-l-2 border-ink-300 pl-3">
                from your resume: “{d.source_quote}”
              </blockquote>
              <StarBody story={d} className="mt-3" />
              {!d.result.trim() && (
                <p className="mt-2 text-xs font-serif text-ink-600">
                  ○ Your resume doesn&apos;t state an outcome for this — add the result yourself after saving.
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
