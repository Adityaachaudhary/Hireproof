"use client";

import { useEffect, useRef, useState } from "react";
import type { Kit } from "@/types/kit";
import { StatusPill } from "@/components/StatusPill";
import { Panel } from "@/components/ui/Panel";
import { Button } from "@/components/ui/Button";
import { KitBuilder } from "@/components/builder/KitBuilder";

type KitStatus = "pending" | "researching" | "generating" | "ready" | "failed";

export interface KitRow {
  id: string;
  title: string | null;
  status: KitStatus;
  progress_step: string | null;
  error_message: string | null;
  input_days: number;
  kit_data: Kit | null;
}

const POLL_INTERVAL_MS = 2500;

export function KitView({ kitId, initial }: { kitId: string; initial: KitRow }) {
  const [row, setRow] = useState<KitRow>(initial);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const isTerminal = row.status === "ready" || row.status === "failed";
    if (isTerminal) return;

    timerRef.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/kits/${kitId}`);
        if (res.ok) {
          const data = await res.json();
          setRow(data.kit);
        }
      } catch {
        // transient network issue — the next poll tick will retry
      }
    }, POLL_INTERVAL_MS);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [row, kitId]);

  if (row.status === "ready" && row.kit_data) {
    return <KitBuilder kitId={kitId} initialKit={row.kit_data} days={row.input_days} />;
  }

  if (row.status === "failed") {
    return (
      <div>
        <h1 className="font-sans text-2xl font-semibold text-ink-950 mb-4">
          {row.title ?? "Kit generation failed"}
        </h1>
        <Panel className="p-6">
          <div className="flex items-center gap-3 mb-3">
            <StatusPill status="failed" />
            <span className="text-sm font-mono text-ink-600">Generation stopped</span>
          </div>
          <p className="text-sm text-ink-700 font-serif mb-4">
            {row.error_message ?? "An unknown error occurred while generating this kit."}
          </p>
          <a href="/kits/new">
            <Button variant="secondary">Try a new kit</Button>
          </a>
        </Panel>
      </div>
    );
  }

  // pending / researching / generating
  return (
    <div>
      <h1 className="font-sans text-2xl font-semibold text-ink-950 mb-4">Generating your kit…</h1>
      <Panel className="p-6">
        <div className="flex items-center gap-3 mb-4">
          <StatusPill status={row.status} />
        </div>
        <p className="text-sm text-ink-700 font-serif mb-1">
          {row.progress_step ?? "Getting started…"}
        </p>
        <p className="text-xs text-ink-500 font-mono">
          This runs research and generation in several steps, so it can take a minute or two.
        </p>
        <div className="mt-5 h-0.5 bg-ink-100 rounded overflow-hidden">
          <div className="h-full bg-ink-950 animate-[loading_1.5s_ease-in-out_infinite]" style={{ width: "40%" }} />
        </div>
      </Panel>
    </div>
  );
}
