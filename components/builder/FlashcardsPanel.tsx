"use client";

import type { Kit } from "@/types/kit";
import { Button } from "@/components/ui/Button";
import { IdTag, StateTag } from "@/components/ui/Panel";
import { updateFlashcard, deleteFlashcard, addManualFlashcard } from "@/lib/builder/kitEdits";

export function FlashcardsPanel({ kit, onChange }: { kit: Kit; onChange: (kit: Kit) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <p className="text-sm font-sans text-ink-500">
          {kit.flashcards.length} card{kit.flashcards.length !== 1 ? "s" : ""}
        </p>
        <Button size="sm" variant="secondary" onClick={() => onChange(addManualFlashcard(kit))}>
          + Add flashcard
        </Button>
      </div>

      {kit.flashcards.length === 0 && (
        <div className="border border-dashed border-ink-300 rounded p-10 text-center text-sm text-ink-500 font-serif">
          No flashcards yet.
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {kit.flashcards.map((f) => (
          <div key={f.id} className="bg-surface border border-ink-200 rounded overflow-hidden">
            {/* Card header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-ink-100 bg-ink-100/40">
              <div className="flex items-center gap-2">
                <IdTag id={f.id} />
                <StateTag state={f.state} />
              </div>
              <button
                type="button"
                aria-label="Delete flashcard"
                onClick={() => onChange(deleteFlashcard(kit, f.id))}
                className="text-ink-400 hover:text-ink-950 transition-colors text-xs px-1"
              >
                ✕
              </button>
            </div>

            {/* Front */}
            <div className="px-3 pt-3 pb-2">
              <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                Front
              </label>
              <textarea
                value={f.front}
                onChange={(e) => onChange(updateFlashcard(kit, f.id, { front: e.target.value }))}
                className="w-full font-serif text-sm text-ink-950 border border-ink-200 rounded p-2.5 resize-y focus-visible:border-ink-950 focus-visible:outline-none"
                rows={4}
              />
            </div>

            {/* Divider */}
            <div className="mx-3 border-t border-dashed border-ink-200" />

            {/* Back */}
            <div className="px-3 pt-2 pb-3">
              <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">
                Back
              </label>
              <textarea
                value={f.back}
                onChange={(e) => onChange(updateFlashcard(kit, f.id, { back: e.target.value }))}
                className="w-full font-serif text-sm text-ink-600 border border-ink-200 rounded p-2.5 resize-y focus-visible:border-ink-950 focus-visible:outline-none"
                rows={4}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
