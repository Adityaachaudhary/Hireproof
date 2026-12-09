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
        "inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-sm border whitespace-nowrap shrink-0",
        status === "ready" && "bg-ink-950 text-paper border-ink-950",
        status === "failed" && "border-ink-950 text-ink-950 border-dashed",
        !isTerminal && "border-ink-300 text-ink-600"
      )}
    >
      <span aria-hidden className={cn(!isTerminal && "animate-pulse")}>{GLYPH[status]}</span>
      {LABEL[status]}
    </span>
  );
}
