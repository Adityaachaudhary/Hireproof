import { cn } from "@/lib/utils/cn";

export function Panel({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("bg-surface border border-ink-200 rounded-lg shadow-card", className)}>{children}</div>
  );
}

export function PanelHeader({ children }: { children: React.ReactNode }) {
  return (
    <div className="border-b border-ink-200 px-4 py-3 flex items-center justify-between gap-3">
      {children}
    </div>
  );
}

/** A stable id shown next to content (r1, q3, f2). Mono, small, functional — not decorative. */
export function IdTag({ id }: { id: string }) {
  return <span className="font-mono text-xs text-ink-500 tabular-nums">{id}</span>;
}

type Priority = "must" | "nice";
/** Priority conveyed by fill vs. outline, never color — solid = must, outline = nice. */
export function PriorityTag({ priority }: { priority: Priority }) {
  if (priority === "must") {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-sans font-medium bg-accent-soft text-accent-ink border border-accent/25 px-2 py-0.5 rounded-sm">
        must-have
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-sans font-medium border border-ink-300 text-ink-600 px-2 py-0.5 rounded-sm">
      nice-to-have
    </span>
  );
}

export function CategoryTag({ category }: { category: string }) {
  return (
    <span className="inline-flex items-center text-xs font-sans text-ink-600 border border-ink-200 px-2 py-0.5 rounded-sm">
      {category}
    </span>
  );
}

/** State conveyed by icon glyph, never color — ● generated, ✎ edited, ✚ manual. */
export function StateTag({ state }: { state: "generated" | "edited" | "manual" }) {
  const glyph = state === "generated" ? "●" : state === "edited" ? "✎" : "✚";
  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono text-ink-500" title={state}>
      {glyph} {state}
    </span>
  );
}

export function DifficultyDots({ difficulty }: { difficulty: 1 | 2 | 3 }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`difficulty ${difficulty} of 3`}>
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={cn(
            "w-1.5 h-1.5 rounded-full",
            n <= difficulty ? "bg-accent" : "bg-ink-200"
          )}
        />
      ))}
    </span>
  );
}

/** Thin progress meter with a label and percentage. */
export function Meter({ label, value, className }: { label?: string; value: number; className?: string }) {
  const pct = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {label && <span className="text-[11px] font-mono text-ink-500 shrink-0">{label}</span>}
      <div
        className="flex-1 h-1.5 bg-ink-100 rounded-full overflow-hidden min-w-[40px]"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label}
      >
        <div className="h-full bg-accent rounded-full transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
      <span className="text-[11px] font-mono text-ink-700 tabular-nums w-9 text-right shrink-0">{pct}%</span>
    </div>
  );
}

export function Divider() {
  return <hr className="border-t border-ink-200" />;
}
