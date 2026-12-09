"use client";

import Link from "next/link";
import type { Kit } from "@/types/kit";
import { Button, buttonClass } from "@/components/ui/Button";
import { IdTag, StateTag } from "@/components/ui/Panel";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import { updateFlashcard, deleteFlashcard, addManualFlashcard } from "@/lib/builder/kitEdits";

const CONFIDENCE_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  1: "No idea",
  2: "Shaky",
  3: "Okay",
  4: "Confident",
  5: "Nailed it",
};

export function FlashcardsPanel({
  kit,
  onChange,
  kitId,
}: {
  kit: Kit;
  onChange: (kit: Kit) => void;
  kitId?: string;
}) {
  const reviewed = kit.flashcards.filter((f) => f.confidence !== null).length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p className="text-sm font-sans text-ink-500">
          {kit.flashcards.length} card{kit.flashcards.length !== 1 ? "s" : ""}
          {kit.flashcards.length > 0 && <span className="font-mono text-xs ml-2">· {reviewed} reviewed</span>}
        </p>
        <div className="flex items-center gap-2">
          {kitId && kit.flashcards.length > 0 && (
            <Link href={`/kits/${kitId}/practice`} className={buttonClass("ghost", "sm")}>
              Practice these →
            </Link>
          )}
          <Button size="sm" variant="secondary" onClick={() => onChange(addManualFlashcard(kit))}>
            + Add flashcard
          </Button>
        </div>
      </div>

      {kit.flashcards.length === 0 && (
        <div className="border border-dashed border-ink-300 rounded p-10 text-center text-sm text-ink-500 font-serif">
          No flashcards yet — add one to start practising.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {kit.flashcards.map((f) => (
          <div
            key={f.id}
            className="bg-surface border border-ink-200 rounded overflow-hidden hover:border-ink-300 transition-colors flex flex-col"
          >
            {/* Card header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-ink-100 bg-ink-100/40">
              <div className="flex items-center gap-2 min-w-0">
                <IdTag id={f.id} />
                <StateTag state={f.state} />
              </div>
              <div className="flex items-center gap-2">
                {f.confidence !== null && (
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-ink-600"
                    title={`Last rated: ${CONFIDENCE_LABELS[f.confidence]}`}
                  >
                    <ConfidenceBars value={f.confidence} />
                    {CONFIDENCE_LABELS[f.confidence]}
                  </span>
                )}
                <button
                  type="button"
                  aria-label="Delete flashcard"
                  onClick={() => onChange(deleteFlashcard(kit, f.id))}
                  className="text-ink-400 hover:text-ink-950 hover:bg-ink-100 rounded transition-colors text-xs px-1.5 py-0.5"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Front */}
            <div className="px-3 pt-3 pb-2">
              <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                Front
              </label>
              <AutoTextarea
                aria-label="Flashcard front"
                value={f.front}
                onChange={(e) => onChange(updateFlashcard(kit, f.id, { front: e.target.value }))}
                placeholder="Question or prompt…"
                className="w-full font-serif text-sm leading-relaxed text-ink-950 border border-ink-200 rounded p-2.5 resize-none focus-visible:border-ink-950 focus-visible:outline-none"
                minRows={2}
              />
            </div>

            {/* Divider */}
            <div className="mx-3 border-t border-dashed border-ink-200" />

            {/* Back */}
            <div className="px-3 pt-2 pb-3">
              <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                Back
              </label>
              <AutoTextarea
                aria-label="Flashcard back"
                value={f.back}
                onChange={(e) => onChange(updateFlashcard(kit, f.id, { back: e.target.value }))}
                placeholder="Answer…"
                className="w-full font-serif text-sm leading-relaxed text-ink-600 border border-ink-200 rounded p-2.5 resize-none focus-visible:border-ink-950 focus-visible:outline-none"
                minRows={2}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ConfidenceBars({ value }: { value: number }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-2.5" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <span
          key={n}
          className={`w-[3px] rounded-[1px] ${n <= value ? "bg-ink-950" : "bg-ink-200"}`}
          style={{ height: `${40 + n * 12}%` }}
        />
      ))}
    </span>
  );
}
