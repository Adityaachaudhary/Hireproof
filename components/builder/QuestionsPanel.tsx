"use client";

import Link from "next/link";
import { useState } from "react";
import type { Kit, Question } from "@/types/kit";
import { Button } from "@/components/ui/Button";
import { Panel, IdTag, PriorityTag, StateTag, DifficultyDots } from "@/components/ui/Panel";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import { RegenerateButton } from "@/components/builder/RegenerateButton";
import {
  updateQuestion,
  moveQuestionCategory,
  deleteQuestion,
  addManualQuestion,
  reorderQuestion,
} from "@/lib/builder/kitEdits";

const CATEGORIES: Question["category"][] = ["technical", "behavioural", "system-design", "company-fit"];
const CATEGORY_LABEL: Record<Question["category"], string> = {
  technical: "Technical",
  behavioural: "Behavioural",
  "system-design": "System design",
  "company-fit": "Company fit",
};

export function QuestionsPanel({
  kit,
  onChange,
  onRegenerate,
  regeneratingSection,
  kitId,
}: {
  kit: Kit;
  onChange: (kit: Kit) => void;
  onRegenerate: (section: Question["category"]) => void;
  regeneratingSection: string | null;
  /** When set, each question links to the mock interview for it. */
  kitId?: string;
}) {
  const [activeCategory, setActiveCategory] = useState<Question["category"]>("technical");
  const requirementById = new Map(kit.role.requirements.map((r) => [r.id, r]));
  const questionsInCategory = kit.questions.filter((q) => q.category === activeCategory);

  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-5 border-b border-ink-200">
        {CATEGORIES.map((cat) => {
          const count = kit.questions.filter((q) => q.category === cat).length;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setActiveCategory(cat)}
              className={`text-sm font-sans px-3 py-2 -mb-px border-b-2 transition-colors ${
                activeCategory === cat
                  ? "border-ink-950 text-ink-950 font-medium"
                  : "border-transparent text-ink-500 hover:text-ink-800"
              }`}
            >
              {CATEGORY_LABEL[cat]}
              <span className={`ml-1.5 text-xs font-mono ${
                activeCategory === cat ? "text-ink-600" : "text-ink-400"
              }`}>{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between mb-3">
        <Button size="sm" variant="secondary" onClick={() => onChange(addManualQuestion(kit, activeCategory))}>
          + Add question
        </Button>
        <RegenerateButton
          busy={regeneratingSection === activeCategory}
          onClick={() => onRegenerate(activeCategory)}
          label={`Regenerate ${CATEGORY_LABEL[activeCategory].toLowerCase()}`}
        />
      </div>

      {questionsInCategory.length === 0 && (
        <div className="border border-dashed border-ink-300 rounded p-10 text-center">
          <p className="text-sm text-ink-600 font-serif mb-1">
            No {CATEGORY_LABEL[activeCategory].toLowerCase()} questions yet.
          </p>
          <p className="text-xs text-ink-500 font-mono">Add one yourself, or regenerate this category.</p>
        </div>
      )}

      <div className="space-y-3">
        {questionsInCategory.map((q, idx) => (
          <Panel key={q.id} className="p-4 hover:border-ink-300 transition-colors">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <IdTag id={q.id} />
                {q.requirement_ids.map((rid) => {
                  const req = requirementById.get(rid);
                  return req ? <PriorityTag key={rid} priority={req.priority} /> : null;
                })}
                <StateTag state={q.state} />
                {kitId && (
                  <Link
                    href={`/kits/${kitId}/mock?q=${encodeURIComponent(q.id)}`}
                    className="text-xs font-mono text-ink-500 hover:text-ink-950 underline underline-offset-2"
                  >
                    practise answering →
                  </Link>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Move up"
                  onClick={() => onChange(reorderQuestion(kit, q.id, "up"))}
                  disabled={idx === 0}
                  className="text-ink-600 hover:text-ink-950 hover:bg-ink-100 rounded disabled:opacity-30 disabled:hover:bg-transparent px-1.5"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label="Move down"
                  onClick={() => onChange(reorderQuestion(kit, q.id, "down"))}
                  disabled={idx === questionsInCategory.length - 1}
                  className="text-ink-600 hover:text-ink-950 hover:bg-ink-100 rounded disabled:opacity-30 disabled:hover:bg-transparent px-1.5"
                >
                  ↓
                </button>
                <select
                  aria-label="Move to category"
                  value={q.category}
                  onChange={(e) => onChange(moveQuestionCategory(kit, q.id, e.target.value as Question["category"]))}
                  className="text-xs border border-ink-300 rounded px-1.5 py-1 bg-surface"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {CATEGORY_LABEL[cat]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label="Delete question"
                  onClick={() => onChange(deleteQuestion(kit, q.id))}
                  className="text-ink-600 hover:text-ink-950 hover:bg-ink-100 rounded px-1.5"
                >
                  ✕
                </button>
              </div>
            </div>

            <AutoTextarea
              aria-label="Question prompt"
              value={q.prompt}
              onChange={(e) => onChange(updateQuestion(kit, q.id, { prompt: e.target.value }))}
              placeholder="Write the question…"
              className="w-full font-serif text-[15px] leading-relaxed text-ink-950 bg-transparent border-none p-0 resize-none focus-visible:outline-none mb-3"
              minRows={1}
            />
            <label className="block text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1.5">Answer outline</label>
            <AutoTextarea
              aria-label="Answer outline"
              value={q.answer_outline}
              onChange={(e) => onChange(updateQuestion(kit, q.id, { answer_outline: e.target.value }))}
              placeholder="Key points a strong answer should hit…"
              className="w-full font-serif text-sm leading-relaxed text-ink-700 bg-ink-100/40 border border-ink-200 rounded p-2.5 resize-none focus-visible:border-ink-950 focus-visible:outline-none"
              minRows={3}
            />

            <div className="flex items-center gap-2 mt-2">
              <span className="text-xs text-ink-500 font-sans">Difficulty</span>
              <select
                value={q.difficulty}
                onChange={(e) => onChange(updateQuestion(kit, q.id, { difficulty: Number(e.target.value) as 1 | 2 | 3 }))}
                className="text-xs border border-ink-300 rounded px-1.5 py-0.5 bg-surface"
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
              <DifficultyDots difficulty={q.difficulty} />
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}
