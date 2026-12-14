"use client";

import { useState } from "react";
import { Button, Spinner } from "@/components/ui/Button";
import { Input, Label } from "@/components/ui/Input";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import {
  COMPETENCIES,
  COMPETENCY_LABEL,
  MAX_FIELD_CHARS,
  MAX_TITLE_CHARS,
  type Competency,
  type StoryInput,
} from "@/types/story";
import { cn } from "@/lib/utils/cn";

export const EMPTY_STORY: StoryInput = {
  title: "",
  situation: "",
  task: "",
  action: "",
  result: "",
  competencies: [],
  source: "manual",
};

const STAR_FIELDS: { key: "situation" | "task" | "action" | "result"; label: string; hint: string }[] = [
  { key: "situation", label: "Situation", hint: "Where were you, and what was going on? One or two sentences." },
  { key: "task", label: "Task", hint: "What were you responsible for?" },
  { key: "action", label: "Action", hint: "What did you do — you, not the team? This is the longest part." },
  { key: "result", label: "Result", hint: "What changed because of it? Numbers if you have them, and what you learned." },
];

const textareaClass =
  "w-full bg-surface border border-ink-300 rounded px-3 py-2 text-sm font-serif text-ink-950 placeholder:text-ink-400 focus-visible:border-accent focus-visible:outline-none transition-colors resize-none leading-relaxed";

/** A theme chip. Selected = filled, unselected = outline (no colour). */
export function CompetencyChip({
  competency,
  selected = true,
  onClick,
  muted = false,
}: {
  competency: Competency;
  selected?: boolean;
  onClick?: () => void;
  muted?: boolean;
}) {
  const className = cn(
    "inline-flex items-center text-xs font-sans px-2 py-0.5 rounded-sm border transition-colors",
    selected ? "bg-accent-soft text-accent-ink border-accent/40" : "border-ink-300 text-ink-600",
    muted && !selected && "border-dashed",
    onClick && !selected && "hover:border-ink-400 hover:text-ink-950"
  );
  if (!onClick) return <span className={className}>{COMPETENCY_LABEL[competency]}</span>;
  return (
    <button type="button" aria-pressed={selected} onClick={onClick} className={className}>
      {COMPETENCY_LABEL[competency]}
    </button>
  );
}

export function StoryEditor({
  initial,
  saving,
  onSave,
  onCancel,
  submitLabel = "Save story",
}: {
  initial: StoryInput;
  saving: boolean;
  onSave: (story: StoryInput) => void;
  onCancel: () => void;
  submitLabel?: string;
}) {
  const [story, setStory] = useState<StoryInput>(initial);
  const [error, setError] = useState<string | null>(null);

  function toggle(c: Competency) {
    setStory((s) => ({
      ...s,
      competencies: s.competencies.includes(c) ? s.competencies.filter((x) => x !== c) : [...s.competencies, c],
    }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!story.title.trim()) {
      setError("Give the story a title.");
      return;
    }
    if (!story.action.trim()) {
      setError("Add the Action — what you did is the heart of the story.");
      return;
    }
    setError(null);
    onSave(story);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label htmlFor="story-title">Title</Label>
        <Input
          id="story-title"
          value={story.title}
          maxLength={MAX_TITLE_CHARS}
          placeholder="e.g. Rescuing the payments migration"
          onChange={(e) => setStory((s) => ({ ...s, title: e.target.value }))}
        />
      </div>

      {STAR_FIELDS.map(({ key, label, hint }) => (
        <div key={key}>
          <div className="flex items-baseline justify-between gap-3 mb-1.5">
            <label htmlFor={`story-${key}`} className="text-sm font-sans font-medium text-ink-800">
              <span className="font-mono text-ink-500 mr-1.5">{label[0]}</span>
              {label}
            </label>
            <span className="text-[11px] font-mono text-ink-400 tabular-nums">
              {story[key].length}/{MAX_FIELD_CHARS}
            </span>
          </div>
          <AutoTextarea
            id={`story-${key}`}
            minRows={key === "action" ? 4 : 2}
            maxLength={MAX_FIELD_CHARS}
            value={story[key]}
            placeholder={hint}
            className={textareaClass}
            onChange={(e) => setStory((s) => ({ ...s, [key]: e.target.value }))}
          />
        </div>
      ))}

      <div>
        <p className="text-sm font-sans font-medium text-ink-800 mb-1.5">Themes this story shows</p>
        <div className="flex flex-wrap gap-1.5">
          {COMPETENCIES.map((c) => (
            <CompetencyChip key={c} competency={c} selected={story.competencies.includes(c)} onClick={() => toggle(c)} />
          ))}
        </div>
        <p className="text-xs font-serif text-ink-500 mt-1.5">
          Themes are how your stories get matched to interview questions. Pick the 1–3 it shows best.
        </p>
      </div>

      {error && <p className="text-sm font-sans text-danger bg-danger-soft border border-danger/25 rounded px-3 py-2">{error}</p>}

      <div className="flex items-center gap-2 pt-1">
        <Button type="submit" disabled={saving}>
          {saving && <Spinner />}
          {submitLabel}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
