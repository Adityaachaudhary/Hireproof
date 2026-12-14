"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import type { Kit, Question } from "@/types/kit";
import { DAILY_FEEDBACK_LIMIT, MIN_ANSWER_WORDS, type MockAttempt } from "@/types/mock";
import { Panel, IdTag, CategoryTag, DifficultyDots } from "@/components/ui/Panel";
import { Button, Spinner, buttonClass } from "@/components/ui/Button";
import { AutoTextarea } from "@/components/ui/AutoTextarea";
import { useToast } from "@/components/ui/Toast";
import { countWords, splitOutline } from "@/lib/mock/text";
import { useSpeech } from "@/lib/mock/useSpeech";
import { FeedbackView } from "@/components/mock/FeedbackView";

type View = { kind: "answer"; parent: MockAttempt | null } | { kind: "feedback"; attempt: MockAttempt };

/**
 * Mock interview for one kit. Each submitted answer = one Groq call (the
 * server returns stored feedback for identical resubmissions). Everything
 * else here — timer, word count, voice input, history — is local.
 */
export function MockInterview({
  kitId,
  kit,
  initialAttempts,
  remainingToday,
  initialQuestionId,
}: {
  kitId: string;
  kit: Kit;
  initialAttempts: MockAttempt[];
  remainingToday: number | null;
  initialQuestionId: string | null;
}) {
  const [attempts, setAttempts] = useState<MockAttempt[]>(initialAttempts);
  const [remaining, setRemaining] = useState<number | null>(remainingToday);
  const questions = kit.questions;
  const [selectedId, setSelectedId] = useState<string | null>(
    initialQuestionId && questions.some((q) => q.id === initialQuestionId) ? initialQuestionId : questions[0]?.id ?? null
  );
  const [view, setView] = useState<View>({ kind: "answer", parent: null });

  const byQuestion = useMemo(() => {
    const m = new Map<string, MockAttempt[]>();
    for (const a of attempts) {
      if (a.parent_attempt_id) continue;
      m.set(a.question_id, [...(m.get(a.question_id) ?? []), a]);
    }
    return m;
  }, [attempts]);

  const question = questions.find((q) => q.id === selectedId) ?? null;
  const history = question ? byQuestion.get(question.id) ?? [] : [];
  const followUpsByParent = useMemo(() => {
    const m = new Map<string, MockAttempt>();
    for (const a of attempts) if (a.parent_attempt_id && !m.has(a.parent_attempt_id)) m.set(a.parent_attempt_id, a);
    return m;
  }, [attempts]);

  function select(id: string) {
    setSelectedId(id);
    setView({ kind: "answer", parent: null });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function nextUnpractised() {
    const next = questions.find((q) => q.id !== selectedId && !byQuestion.has(q.id));
    if (next) select(next.id);
  }

  function onResult(attempt: MockAttempt, rem: number | null) {
    setAttempts((cur) => (cur.some((a) => a.id === attempt.id) ? cur : [attempt, ...cur]));
    if (rem !== null) setRemaining(rem);
    // A follow-up answer is shown nested under the original feedback.
    const parent = attempt.parent_attempt_id ? attempts.find((a) => a.id === attempt.parent_attempt_id) : null;
    setView({ kind: "feedback", attempt: parent ?? attempt });
  }

  const practised = questions.filter((q) => byQuestion.has(q.id)).length;

  if (questions.length === 0) {
    return (
      <Panel className="p-8 text-center">
        <p className="font-sans font-medium text-ink-950 mb-1">No questions in this kit</p>
        <Link href={`/kits/${kitId}`} className={buttonClass("secondary")}>
          Back to kit
        </Link>
      </Panel>
    );
  }

  return (
    <div className="animate-fade-up">
      <Link href={`/kits/${kitId}`} className="text-xs font-mono text-ink-500 hover:text-ink-950 inline-block mb-3">
        ← Back to kit
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-5">
        <div>
          <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Mock interview</h1>
          <p className="text-sm text-ink-600 font-serif mt-1">
            {kit.role.title} · {kit.source.company}. Answer out loud or in writing, then get scored feedback and a
            follow-up question.
          </p>
        </div>
        <div className="text-right">
          <p className="text-xs font-mono text-ink-500">
            {practised}/{questions.length} questions practised
          </p>
          {remaining !== null && (
            <p className="text-xs font-mono text-ink-500" title="Each AI review is one call to the AI model">
              {remaining}/{DAILY_FEEDBACK_LIMIT} AI reviews left today
            </p>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1fr)_260px] gap-5 items-start">
        <div className="space-y-4 min-w-0">
          {question && (
            <>
              <QuestionCard question={question} kit={kit} />
              {view.kind === "answer" ? (
                <AnswerBox
                  key={`${question.id}-${view.parent?.id ?? "main"}-${history.length}`}
                  kitId={kitId}
                  question={question}
                  parent={view.parent}
                  disabled={remaining === 0}
                  onResult={onResult}
                  onCancel={view.parent ? () => setView({ kind: "feedback", attempt: view.parent! }) : undefined}
                />
              ) : (
                <FeedbackView
                  attempt={view.attempt}
                  followUpAttempt={followUpsByParent.get(view.attempt.id) ?? null}
                  onAnswerFollowUp={() => setView({ kind: "answer", parent: view.attempt })}
                  onTryAgain={() => setView({ kind: "answer", parent: null })}
                  onNext={byQuestion.size < questions.length ? nextUnpractised : undefined}
                />
              )}
              {history.length > 0 && (
                <History
                  attempts={history}
                  activeId={view.kind === "feedback" ? view.attempt.id : null}
                  onOpen={(a) => setView({ kind: "feedback", attempt: a })}
                />
              )}
            </>
          )}
        </div>

        <QuestionList questions={questions} selectedId={selectedId} byQuestion={byQuestion} onSelect={select} />
      </div>
    </div>
  );
}

function QuestionCard({ question, kit }: { question: Question; kit: Kit }) {
  const [showPoints, setShowPoints] = useState(false);
  const points = splitOutline(question.answer_outline);
  const reqs = kit.role.requirements.filter((r) => question.requirement_ids.includes(r.id));
  return (
    <Panel className="p-5">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <IdTag id={question.id} />
        <CategoryTag category={question.category} />
        <DifficultyDots difficulty={question.difficulty} />
      </div>
      <p className="font-serif text-lg text-ink-950 leading-relaxed">{question.prompt}</p>
      {reqs.length > 0 && (
        <p className="text-xs font-mono text-ink-500 mt-3">tests: {reqs.map((r) => r.id).join(", ")}</p>
      )}
      {points.length > 0 && (
        <div className="mt-3">
          <button type="button" onClick={() => setShowPoints((v) => !v)} className="text-xs font-mono text-ink-500 hover:text-ink-950 underline underline-offset-2">
            {showPoints ? "Hide expected points" : "Peek at expected points"}
          </button>
          {showPoints && (
            <ul className="mt-2 space-y-1">
              {points.map((p, i) => (
                <li key={i} className="text-sm font-serif text-ink-700 flex gap-2">
                  <span className="font-mono text-xs text-ink-400 mt-0.5">{i + 1}.</span>
                  {p}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Panel>
  );
}

function formatTime(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
}

function AnswerBox({
  kitId,
  question,
  parent,
  disabled,
  onResult,
  onCancel,
}: {
  kitId: string;
  question: Question;
  parent: MockAttempt | null;
  disabled: boolean;
  onResult: (attempt: MockAttempt, remaining: number | null) => void;
  onCancel?: () => void;
}) {
  const toast = useToast();
  const [answer, setAnswer] = useState("");
  const [usedVoice, setUsedVoice] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const speech = useSpeech((text) => {
    if (!text) return;
    setUsedVoice(true);
    setStartedAt((s) => s ?? Date.now());
    setAnswer((cur) => (cur ? `${cur.trimEnd()} ${text}` : text));
  });

  useEffect(() => {
    if (startedAt === null) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt) / 1000)), 1000);
    return () => clearInterval(t);
  }, [startedAt]);

  const words = countWords(answer);
  const tooShort = words < MIN_ANSWER_WORDS;

  async function submit() {
    if (tooShort || submitting) return;
    speech.stop();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/kits/${kitId}/mock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question_id: question.id,
          answer,
          mode: usedVoice ? "voice" : "text",
          duration_sec: startedAt ? Math.round((Date.now() - startedAt) / 1000) : null,
          parent_attempt_id: parent?.id ?? null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.attempt) {
        toast.show(data?.error?.message ?? "Couldn't get feedback — please try again. Your answer is still here.", "error");
        return;
      }
      if (data.cached) toast.show("Same answer as before — showing your saved feedback (no new AI call).", "info");
      onResult(data.attempt as MockAttempt, typeof data.remaining_today === "number" ? data.remaining_today : null);
    } catch {
      toast.show("Network error — your answer is still here, try again.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Panel className="p-5">
      {parent?.feedback.follow_up && (
        <div className="mb-4 border-l-2 border-accent pl-3">
          <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Follow-up</p>
          <p className="font-serif text-ink-950 leading-relaxed">{parent.feedback.follow_up}</p>
        </div>
      )}

      <div className="flex items-center justify-between gap-3 mb-2">
        <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">Your answer</p>
        <span className="text-xs font-mono text-ink-500 tabular-nums">
          {startedAt ? formatTime(elapsed) : "timer starts when you do"}
        </span>
      </div>

      <AutoTextarea
        minRows={7}
        value={answer}
        disabled={submitting}
        maxLength={12000}
        placeholder={
          question.category === "behavioural" && !parent
            ? "Answer as you would out loud: the situation, your task, what you did, and the result."
            : "Answer as you would in the interview…"
        }
        onChange={(e) => {
          setAnswer(e.target.value);
          if (startedAt === null && e.target.value) setStartedAt(Date.now());
        }}
        className="w-full bg-surface border border-ink-300 rounded px-3 py-2 text-sm font-serif text-ink-950 placeholder:text-ink-400 focus-visible:border-accent focus-visible:outline-none resize-none leading-relaxed"
      />
      {speech.listening && speech.interim && (
        <p className="text-sm font-serif text-ink-400 italic mt-1">{speech.interim}…</p>
      )}
      {speech.error && <p className="text-xs font-sans text-ink-950 mt-1">{speech.error}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 mt-3">
        <div className="flex items-center gap-2">
          {speech.supported ? (
            <Button
              type="button"
              variant={speech.listening ? "primary" : "secondary"}
              size="sm"
              onClick={() => (speech.listening ? speech.stop() : speech.start())}
              disabled={submitting}
              aria-pressed={speech.listening}
            >
              {speech.listening ? "● Stop recording" : "○ Answer by voice"}
            </Button>
          ) : (
            <span className="text-xs font-mono text-ink-400">Voice input needs Chrome, Edge or Safari</span>
          )}
          <span className={`text-xs font-mono tabular-nums ${tooShort ? "text-ink-400" : "text-ink-600"}`}>
            {words} words{tooShort ? ` · ${MIN_ANSWER_WORDS} minimum` : ""}
          </span>
        </div>
        <div className="flex items-center gap-2">
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
          )}
          <Button onClick={submit} disabled={tooShort || submitting || disabled}>
            {submitting && <Spinner />}
            {submitting ? "Reviewing…" : disabled ? "Daily limit reached" : "Get feedback"}
          </Button>
        </div>
      </div>
    </Panel>
  );
}

function History({
  attempts,
  activeId,
  onOpen,
}: {
  attempts: MockAttempt[];
  activeId: string | null;
  onOpen: (a: MockAttempt) => void;
}) {
  const ordered = [...attempts].sort((a, b) => a.created_at.localeCompare(b.created_at));
  return (
    <Panel className="p-4">
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-3">
        Your attempts at this question
      </p>
      <div className="flex items-end gap-2 h-16 mb-3" aria-label="Scores over time">
        {ordered.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onOpen(a)}
            title={`${a.score}/10 · ${new Date(a.created_at).toLocaleString()}`}
            className="flex-1 max-w-[28px] flex flex-col items-center justify-end h-full gap-1"
          >
            <div
              className={`w-full rounded-t-sm ${a.id === activeId ? "bg-accent" : "bg-ink-300 hover:bg-ink-600"}`}
              style={{ height: `${Math.max(6, a.score * 10)}%` }}
            />
            <span className="text-[10px] font-mono text-ink-500 tabular-nums">{a.score}</span>
          </button>
        ))}
      </div>
    </Panel>
  );
}

function QuestionList({
  questions,
  selectedId,
  byQuestion,
  onSelect,
}: {
  questions: Question[];
  selectedId: string | null;
  byQuestion: Map<string, MockAttempt[]>;
  onSelect: (id: string) => void;
}) {
  return (
    <Panel className="p-2 lg:sticky lg:top-16 max-h-[70vh] overflow-y-auto">
      <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest px-2 py-1.5">Questions</p>
      <ul>
        {questions.map((q) => {
          const tries = byQuestion.get(q.id) ?? [];
          const best = tries.length ? Math.max(...tries.map((t) => t.score)) : null;
          return (
            <li key={q.id}>
              <button
                type="button"
                onClick={() => onSelect(q.id)}
                aria-current={q.id === selectedId}
                className={`w-full text-left px-2 py-2 rounded flex items-start gap-2 ${
                  q.id === selectedId ? "bg-accent-soft text-accent-ink font-medium" : "hover:bg-ink-100 text-ink-800"
                }`}
              >
                <span className={`font-mono text-xs mt-0.5 ${q.id === selectedId ? "text-ink-300" : "text-ink-400"}`}>{q.id}</span>
                <span className="text-xs font-sans leading-snug flex-1 line-clamp-2">{q.prompt}</span>
                <span className={`font-mono text-xs shrink-0 ${q.id === selectedId ? "text-accent" : "text-ink-500"}`}>
                  {best === null ? "○" : `${best}/10`}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
