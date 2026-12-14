"use client";

import { STAGES, STAGE_GLYPH, STAGE_LABEL, type Stage } from "@/types/application";
import { cn } from "@/lib/utils/cn";

/** Native select for an application's stage — keyboard and touch friendly. */
export function StageSelect({
  value,
  onChange,
  disabled,
  size = "sm",
  id,
  className,
}: {
  value: Stage;
  onChange: (stage: Stage) => void;
  disabled?: boolean;
  size?: "sm" | "md";
  id?: string;
  className?: string;
}) {
  return (
    <select
      id={id}
      value={value}
      disabled={disabled}
      aria-label="Application stage"
      onChange={(e) => onChange(e.target.value as Stage)}
      className={cn(
        "bg-surface border border-ink-300 rounded font-sans text-ink-950 hover:border-ink-400 focus-visible:border-accent focus-visible:outline-none disabled:opacity-50 cursor-pointer",
        size === "sm" ? "text-xs px-1.5 py-1" : "text-sm px-2 py-1.5",
        className
      )}
    >
      {STAGES.map((s) => (
        <option key={s} value={s}>
          {STAGE_GLYPH[s]} {STAGE_LABEL[s]}
        </option>
      ))}
    </select>
  );
}

/** Read-only stage badge: glyph + label, filled only for an offer. */
export function StageBadge({ stage }: { stage: Stage }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-sm border whitespace-nowrap",
        stage === "offer" && "bg-success-soft text-success border-success/30",
        stage === "rejected" && "bg-danger-soft text-danger border-danger/30",
        stage === "withdrawn" && "border-dashed border-ink-300 text-ink-500",
        (stage === "interviewing" || stage === "screening") && "bg-accent-soft text-accent-ink border-accent/30",
        (stage === "saved" || stage === "applied") && "border-ink-300 text-ink-700"
      )}
    >
      <span aria-hidden>{STAGE_GLYPH[stage]}</span>
      {STAGE_LABEL[stage]}
    </span>
  );
}
