"use client";

import { Button, Spinner } from "@/components/ui/Button";

export function RegenerateButton({ busy, onClick, label }: { busy: boolean; onClick: () => void; label: string }) {
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      onClick={onClick}
      title="Replaces generated items; your edits and manual items are kept"
    >
      {busy ? <Spinner className="w-3 h-3" /> : <span aria-hidden>↻</span>}
      {busy ? "Regenerating…" : label}
    </Button>
  );
}
