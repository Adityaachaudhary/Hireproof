"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Kit } from "@/types/kit";
import type { Story } from "@/types/story";
import { Panel, IdTag, CategoryTag } from "@/components/ui/Panel";
import { buttonClass } from "@/components/ui/Button";
import { CompetencyChip } from "@/components/stories/StoryEditor";
import { StarBody } from "@/components/stories/StoryBank";
import { matchStoriesToKit, type StorySuggestion } from "@/lib/story/match";

/**
 * The kit's "Stories" tab: which story from the user's story bank answers
 * each behavioural / company-fit question, and which themes have no story.
 * Matching is rules-only and runs here in the browser (lib/story/match.ts).
 */
export function StoriesPanel({ kit }: { kit: Kit }) {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/stories");
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok) {
          setError(data?.error?.message ?? "Couldn't load your stories.");
          setStories([]);
          return;
        }
        setStories((data?.stories ?? []) as Story[]);
      } catch {
        if (!cancelled) {
          setError("Couldn't load your stories.");
          setStories([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const match = useMemo(() => (stories ? matchStoriesToKit(kit, stories) : null), [kit, stories]);
  const byId = useMemo(() => new Map((stories ?? []).map((s) => [s.id, s])), [stories]);
  const questionsById = useMemo(() => new Map(kit.questions.map((q) => [q.id, q])), [kit.questions]);

  if (stories === null || !match) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-20 rounded" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <Panel className="p-5">
        <p className="text-sm font-sans text-danger bg-danger-soft border border-danger/25 rounded px-3 py-2">{error}</p>
      </Panel>
    );
  }

  if (match.questions.length === 0) {
    return (
      <Panel className="p-5">
        <p className="text-sm font-serif text-ink-600">
          This kit has no behavioural or company-fit questions, so there&apos;s nothing to match stories to.
        </p>
      </Panel>
    );
  }

  if (stories.length === 0) {
    return (
      <Panel className="p-6 text-center">
        <p className="font-sans font-semibold text-ink-950 mb-1">Your story bank is empty</p>
        <p className="text-sm font-serif text-ink-600 mb-5 max-w-md mx-auto">
          This kit has {match.questions.length} behavioural question{match.questions.length === 1 ? "" : "s"}. Write a
          few STAR stories once and they&apos;ll be matched here — and in every future kit.
        </p>
        <Link href="/stories" className={buttonClass()}>
          Open story bank →
        </Link>
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <Panel className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Story coverage</p>
            <p className="font-sans text-lg font-semibold text-ink-950">
              {match.answered} of {match.questions.length} questions have a story
            </p>
            <p className="text-sm font-serif text-ink-600 mt-0.5">
              Suggestions come from the themes and words your stories share with each question. You pick what to tell.
            </p>
          </div>
          <Link href="/stories" className={buttonClass("secondary", "sm")}>
            Story bank →
          </Link>
        </div>

        {match.gaps.length > 0 && (
          <div className="mt-4 pt-4 border-t border-ink-200">
            <p className="text-sm font-sans font-medium text-ink-800 mb-2">
              ○ No story yet for {match.gaps.length === 1 ? "this theme" : "these themes"} this role asks about:
            </p>
            <div className="flex flex-wrap gap-1.5">
              {match.gaps.map((c) => (
                <Link
                  key={c}
                  href={`/stories?theme=${c}`}
                  className="hover:opacity-80"
                  title="Write a story for this theme"
                >
                  <CompetencyChip competency={c} selected={false} muted />
                  <span className="sr-only"> — write a story</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </Panel>

      {match.questions.map((qm) => {
        const q = questionsById.get(qm.question_id);
        if (!q) return null;
        return (
          <Panel key={qm.question_id} className="p-4">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <IdTag id={q.id} />
              <CategoryTag category={q.category} />
              {qm.competencies.map((c) => (
                <CompetencyChip key={c} competency={c} selected={false} />
              ))}
            </div>
            <p className="font-serif text-ink-950 leading-relaxed">{q.prompt}</p>

            <div className="mt-3 space-y-2">
              {qm.suggestions.length === 0 ? (
                <p className="text-sm font-serif text-ink-500">
                  ○ No matching story.{" "}
                  {qm.competencies[0] ? (
                    <Link href={`/stories?theme=${qm.competencies[0]}`} className="underline hover:text-ink-950">
                      Write one about {qm.competencies.length > 1 ? "these themes" : "this theme"}
                    </Link>
                  ) : (
                    <Link href="/stories" className="underline hover:text-ink-950">
                      Write one
                    </Link>
                  )}
                  .
                </p>
              ) : (
                qm.suggestions.map((sug, i) => {
                  const story = byId.get(sug.story_id);
                  return story ? <SuggestionRow key={sug.story_id} story={story} suggestion={sug} best={i === 0} /> : null;
                })
              )}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

function SuggestionRow({ story, suggestion, best }: { story: Story; suggestion: StorySuggestion; best: boolean }) {
  const [open, setOpen] = useState(false);
  const why =
    suggestion.shared_competencies.length > 0
      ? `shared themes: ${suggestion.shared_competencies.join(", ")}`
      : `shared words: ${suggestion.shared_words.join(", ")}`;
  return (
    <div className="border border-ink-200 rounded">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left px-3 py-2 flex items-center justify-between gap-3 hover:bg-ink-100"
      >
        <span className="min-w-0">
          <span className="font-mono text-ink-500 mr-2">{best ? "●" : "◐"}</span>
          <span className="text-sm font-sans font-medium text-ink-950">{story.title}</span>
          <span className="text-xs font-mono text-ink-500 ml-2">{why}</span>
        </span>
        <span className="text-xs font-mono text-ink-400 shrink-0">{open ? "hide" : "show"}</span>
      </button>
      {open && <StarBody story={story} className="mx-3 mb-3 mt-1" />}
    </div>
  );
}
