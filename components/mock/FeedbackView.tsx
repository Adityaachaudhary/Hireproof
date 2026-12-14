"use client";

import { useState } from "react";
import type { MockAttempt } from "@/types/mock";
import { Panel } from "@/components/ui/Panel";
import { Button } from "@/components/ui/Button";

/** Score bar out of 10: filled cells, no colour. */
function ScoreCells({ score }: { score: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${score} out of 10`}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className={`w-3 h-3 rounded-[2px] ${i < score ? "bg-accent" : "bg-ink-100"}`} />
      ))}
    </div>
  );
}

function scoreLabel(score: number): string {
  if (score >= 9) return "Excellent";
  if (score >= 7) return "Solid";
  if (score >= 5) return "Acceptable";
  if (score >= 3) return "Weak";
  return "Off target";
}

export function FeedbackView({
  attempt,
  followUpAttempt,
  onAnswerFollowUp,
  onTryAgain,
  onNext,
  nested = false,
}: {
  attempt: MockAttempt;
  followUpAttempt?: MockAttempt | null;
  onAnswerFollowUp?: () => void;
  onTryAgain?: () => void;
  onNext?: () => void;
  nested?: boolean;
}) {
  const f = attempt.feedback;
  const [showAnswer, setShowAnswer] = useState(false);
  const covered = new Set(f.covered);
  const m = f.metrics;

  return (
    <Panel className={`p-5 space-y-5 ${nested ? "border-dashed" : "border-accent/40"}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">
            {attempt.parent_attempt_id ? "Follow-up feedback" : "Feedback"}
          </p>
          <p className="font-sans text-lg font-semibold text-ink-950">{f.verdict}</p>
        </div>
        <div className="text-right shrink-0">
          <p className="font-sans text-3xl font-semibold text-ink-950 tabular-nums leading-none">
            {f.score}
            <span className="text-base text-ink-400">/10</span>
          </p>
          <p className="text-xs font-mono text-ink-500 mt-1">{scoreLabel(f.score)}</p>
          <div className="mt-1.5">
            <ScoreCells score={f.score} />
          </div>
        </div>
      </div>

      {f.outline_points.length > 0 && (
        <Section title={`Expected points · ${covered.size} of ${f.outline_points.length} covered`}>
          <ul className="space-y-1.5">
            {f.outline_points.map((p, i) => (
              <li key={i} className={`text-sm font-serif flex gap-2.5 ${covered.has(i) ? "text-ink-950" : "text-ink-500"}`}>
                <span className="font-mono shrink-0" aria-label={covered.has(i) ? "covered" : "missed"}>
                  {covered.has(i) ? "●" : "○"}
                </span>
                {p}
              </li>
            ))}
          </ul>
        </Section>
      )}

      {f.star && (
        <Section title="STAR structure">
          <div className="flex flex-wrap gap-2">
            {(["situation", "task", "action", "result"] as const).map((k) => (
              <span
                key={k}
                className={`text-xs font-sans px-2 py-0.5 rounded-sm border ${
                  f.star![k] ? "bg-success-soft text-success border-success/30" : "border-dashed border-ink-400 text-ink-500"
                }`}
              >
                {f.star![k] ? "●" : "○"} {k[0]!.toUpperCase() + k.slice(1)}
              </span>
            ))}
          </div>
        </Section>
      )}

      <div className="grid sm:grid-cols-2 gap-5">
        {f.strengths.length > 0 && (
          <Section title="What worked">
            <ul className="space-y-1.5">
              {f.strengths.map((s, i) => (
                <li key={i} className="text-sm font-serif text-ink-800 flex gap-2">
                  <span className="font-mono text-ink-400">+</span>
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        )}
        {f.improvements.length > 0 && (
          <Section title="To improve">
            <ul className="space-y-1.5">
              {f.improvements.map((s, i) => (
                <li key={i} className="text-sm font-serif text-ink-800 flex gap-2">
                  <span className="font-mono text-ink-400">→</span>
                  {s}
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>

      {f.best_line && (
        <blockquote className="text-sm font-serif text-ink-700 border-l-2 border-ink-300 pl-3 italic">
          Strongest line: “{f.best_line}”
        </blockquote>
      )}

      <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs font-mono text-ink-500 border-t border-ink-100 pt-3">
        <span>{m.words} words</span>
        {m.duration_sec !== null && (
          <span>
            {Math.floor(m.duration_sec / 60)}m {m.duration_sec % 60}s
          </span>
        )}
        {m.words_per_minute !== null && attempt.mode === "voice" && <span>{m.words_per_minute} wpm</span>}
        <span>
          {m.filler_words} filler word{m.filler_words === 1 ? "" : "s"}
          {m.top_fillers.length ? ` (${m.top_fillers.join(", ")})` : ""}
        </span>
        <span>{attempt.mode === "voice" ? "voice" : "typed"}</span>
        <button type="button" onClick={() => setShowAnswer((v) => !v)} className="underline underline-offset-2 hover:text-ink-950">
          {showAnswer ? "hide your answer" : "show your answer"}
        </button>
      </div>
      {showAnswer && <p className="text-sm font-serif text-ink-700 whitespace-pre-wrap leading-relaxed">{attempt.answer}</p>}

      {f.follow_up && !nested && (
        <div className="border border-ink-200 rounded p-4 bg-paper">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">
            The interviewer follows up
          </p>
          <p className="font-serif text-ink-950 leading-relaxed">{f.follow_up}</p>
          {followUpAttempt ? (
            <div className="mt-4">
              <FeedbackView attempt={followUpAttempt} nested />
            </div>
          ) : (
            onAnswerFollowUp && (
              <Button size="sm" className="mt-3" onClick={onAnswerFollowUp}>
                Answer the follow-up
              </Button>
            )
          )}
        </div>
      )}

      {!nested && (onTryAgain || onNext) && (
        <div className="flex flex-wrap gap-2">
          {onTryAgain && (
            <Button variant="secondary" onClick={onTryAgain}>
              Try this question again
            </Button>
          )}
          {onNext && (
            <Button variant="ghost" onClick={onNext}>
              Next unpractised question →
            </Button>
          )}
        </div>
      )}
    </Panel>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">{title}</p>
      {children}
    </div>
  );
}
