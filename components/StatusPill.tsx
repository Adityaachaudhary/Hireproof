import { cn } from "@/lib/utils/cn";

type Status = "pending" | "researching" | "generating" | "ready" | "failed";

const GLYPH: Record<Status, string> = {
  pending: "○",
  researching: "◐",
  generating: "◑",
  ready: "●",
  failed: "✕",
};

const LABEL: Record<Status, string> = {
  pending: "Queued",
  researching: "Researching",
  generating: "Generating",
  ready: "Ready",
  failed: "Failed",
};

export function StatusPill({ status }: { status: Status }) {
  const isTerminal = status === "ready" || status === "failed";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-full border whitespace-nowrap shrink-0",
        status === "ready" && "bg-success-soft text-success border-success/25",
        status === "failed" && "bg-danger-soft text-danger border-danger/25",
        status === "pending" && "bg-ink-100 text-ink-600 border-ink-200",
        (status === "researching" || status === "generating") && "bg-accent-soft text-accent-ink border-accent/25"
      )}
    >
      <span aria-hidden className={cn(!isTerminal && "animate-pulse")}>{GLYPH[status]}</span>
      {LABEL[status]}
    </span>
  );
}
