"use client";

import { useEffect, useState } from "react";
import { Check, Mic } from "lucide-react";
import { cn } from "@/lib/utils/cn";

const TABS = ["Brief", "Your fit", "Questions", "Mock", "Schedule"] as const;
type Tab = (typeof TABS)[number];

const CYCLE_MS = 3800;

/**
 * Interactive, illustrative preview of a kit on the landing page. Cycles
 * through its tabs on its own; hovering pauses it, clicking a tab takes over.
 * Static example data only — no requests.
 */
export function KitDemo() {
  const [tab, setTab] = useState<Tab>("Questions");
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!auto || paused) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(() => setTab((cur) => TABS[(TABS.indexOf(cur) + 1) % TABS.length]!), CYCLE_MS);
    return () => clearTimeout(t);
  }, [tab, auto, paused]);

  return (
    <div
      className="relative animate-fade-up [animation-delay:200ms]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="absolute -inset-4 rounded-2xl bg-accent-soft rotate-[2deg] transition-transform duration-700 hover:rotate-[1deg]" aria-hidden />
      <div className="relative bg-surface border border-ink-200 rounded-xl shadow-pop overflow-hidden">
        <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-ink-200 bg-ink-100/60">
          <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
          <span className="w-2.5 h-2.5 rounded-full bg-ink-300" />
          <span className="ml-3 text-[11px] font-mono text-ink-400 truncate">prepkit / senior-frontend-engineer</span>
          {auto && (
            <span className="ml-auto flex items-center gap-1.5 text-[10px] font-mono text-ink-400 shrink-0">
              <span className={cn("w-1.5 h-1.5 rounded-full bg-accent", !paused && "animate-pulse")} />
              {paused ? "paused" : "live demo"}
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-ink-200">
          <div className="min-w-0">
            <p className="font-sans font-semibold text-sm text-ink-950 truncate">Senior Frontend Engineer</p>
            <p className="text-xs font-serif text-ink-500">Example company · Remote</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-sans font-medium px-2 py-0.5 rounded-full bg-success-soft text-success border border-success/25 shrink-0">
            ● Ready
          </span>
        </div>

        <div className="flex gap-1 px-2 border-b border-ink-200 text-xs font-sans overflow-x-auto" role="tablist" aria-label="Kit preview">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => {
                setTab(t);
                setAuto(false);
              }}
              className={cn(
                "relative px-2 py-2.5 whitespace-nowrap transition-colors",
                tab === t ? "text-ink-950 font-medium" : "text-ink-400 hover:text-ink-700"
              )}
            >
              {t}
              <span
                className={cn(
                  "absolute left-2 right-2 -bottom-px h-0.5 rounded-full bg-accent origin-left transition-transform duration-300",
                  tab === t ? "scale-x-100" : "scale-x-0"
                )}
              />
            </button>
          ))}
        </div>

        {/* Progress of the auto-cycle */}
        <div className="h-0.5 bg-transparent">
          {auto && !paused && <div key={tab} className="h-full bg-accent/40 animate-[demo-progress_3800ms_linear_forwards]" />}
        </div>

        <div key={tab} className="p-4 pb-10 sm:pb-12 min-h-[330px] animate-fade-up">
          {tab === "Brief" && <BriefPane />}
          {tab === "Your fit" && <FitPane />}
          {tab === "Questions" && <QuestionsPane />}
          {tab === "Mock" && <MockPane />}
          {tab === "Schedule" && <SchedulePane />}
        </div>
      </div>

      <div className="hidden sm:flex absolute -left-5 -bottom-7 items-center gap-2.5 bg-surface border border-ink-200 rounded-lg shadow-pop px-3 py-2.5 animate-[float_5s_ease-in-out_infinite]">
        <span className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-success-soft text-success">
          <Mic className="w-4 h-4" strokeWidth={2} aria-hidden />
        </span>
        <div>
          <p className="text-xs font-sans font-semibold text-ink-950">Mock answer scored</p>
          <p className="text-[11px] font-mono text-ink-500">8 / 10 · 5 of 6 points</p>
        </div>
      </div>
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-2">{children}</p>;
}

function Bar({ label, pct, delay = 0 }: { label: string; pct: number; delay?: number }) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setW(pct), 60 + delay);
    return () => clearTimeout(t);
  }, [pct, delay]);
  return (
    <div className="border border-ink-200 rounded-lg px-3 py-2">
      <div className="flex justify-between text-[11px] font-mono text-ink-500 mb-1.5">
        <span>{label}</span>
        <span className="text-ink-800 tabular-nums">{pct}%</span>
      </div>
      <div className="h-1.5 bg-ink-100 rounded-full overflow-hidden">
        <div className="h-full bg-accent rounded-full transition-[width] duration-1000 ease-out" style={{ width: `${w}%` }} />
      </div>
    </div>
  );
}

function Stagger({ i, children, className }: { i: number; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("animate-fade-up", className)} style={{ animationDelay: `${i * 80}ms` }}>
      {children}
    </div>
  );
}

function BriefPane() {
  return (
    <div className="space-y-3">
      <Stagger i={0}>
        <Label>Summary</Label>
        <p className="text-sm font-serif text-ink-800 leading-relaxed">
          A developer-tools company building a collaborative design platform used by product teams. Engineering values
          performance, accessibility and shipping small, often.
        </p>
      </Stagger>
      <Stagger i={1}>
        <Label>What they look for</Label>
        <div className="flex flex-wrap gap-1.5">
          {["React at scale", "Web performance", "Design systems", "Mentoring", "Ownership"].map((t) => (
            <span key={t} className="text-xs font-sans text-ink-700 border border-ink-200 rounded-full px-2.5 py-1">
              {t}
            </span>
          ))}
        </div>
      </Stagger>
      <Stagger i={2}>
        <Label>Sources · 3</Label>
        <ul className="space-y-1 text-xs font-mono text-ink-500">
          <li>[1] example.com/about</li>
          <li>[2] example.com/careers/engineering</li>
          <li>[3] public interview discussion</li>
        </ul>
      </Stagger>
    </div>
  );
}

function FitPane() {
  const rows = [
    { req: "5+ years with React and TypeScript", fit: "strong" },
    { req: "Performance profiling and optimisation", fit: "strong" },
    { req: "Building a component library", fit: "partial" },
    { req: "Experience with WebSockets / real-time", fit: "missing" },
  ] as const;
  const badge = {
    strong: "bg-success-soft text-success border-success/30",
    partial: "bg-warning-soft text-warning border-warning/30",
    missing: "bg-danger-soft text-danger border-danger/30 border-dashed",
  };
  const glyph = { strong: "●", partial: "◐", missing: "○" };
  return (
    <div className="space-y-2">
      {rows.map((r, i) => (
        <Stagger key={r.req} i={i} className="flex items-center gap-3 border border-ink-200 rounded-lg px-3 py-2.5">
          <span className="flex-1 text-sm font-serif text-ink-800">{r.req}</span>
          <span className={cn("text-[11px] font-sans font-medium border rounded-full px-2 py-0.5 capitalize shrink-0", badge[r.fit])}>
            {glyph[r.fit]} {r.fit}
          </span>
        </Stagger>
      ))}
      <Stagger i={4} className="pt-1">
        <Bar label="resume fit" pct={72} delay={300} />
      </Stagger>
    </div>
  );
}

function QuestionsPane() {
  const qs = [
    { id: "q1", text: "Walk me through how you'd reduce the bundle size of a large React app.", d: 3, tag: "technical" },
    { id: "q2", text: "Tell me about a time you pushed back on a product decision.", d: 2, tag: "behavioural" },
    { id: "q3", text: "Design a real-time collaborative text editor.", d: 3, tag: "system design" },
  ];
  return (
    <div className="space-y-2.5">
      {qs.map((q, i) => (
        <Stagger key={q.id} i={i} className="border border-ink-200 rounded-lg p-3 hover:border-accent/40 transition-colors">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono text-xs text-ink-500">{q.id}</span>
            <span className="text-[10px] font-sans font-medium bg-accent-soft text-accent-ink border border-accent/25 px-1.5 py-0.5 rounded-sm">
              must-have
            </span>
            <span className="text-[10px] font-sans text-ink-500 border border-ink-200 px-1.5 py-0.5 rounded-sm hidden sm:inline">
              {q.tag}
            </span>
            <span className="ml-auto inline-flex gap-0.5">
              {[1, 2, 3].map((n) => (
                <span key={n} className={`w-1.5 h-1.5 rounded-full ${n <= q.d ? "bg-accent" : "bg-ink-200"}`} />
              ))}
            </span>
          </div>
          <p className="text-sm font-serif text-ink-800 leading-snug">{q.text}</p>
        </Stagger>
      ))}
      <Stagger i={3} className="pt-1">
        <Bar label="coverage" pct={100} delay={250} />
      </Stagger>
    </div>
  );
}

function MockPane() {
  const points = [
    { text: "Measure first with a bundle analyser", ok: true },
    { text: "Code-split routes and heavy components", ok: true },
    { text: "Tree-shake and replace large dependencies", ok: true },
    { text: "Set a performance budget in CI", ok: false },
  ];
  return (
    <div className="space-y-3">
      <Stagger i={0} className="flex items-center justify-between gap-3">
        <div>
          <Label>Score</Label>
          <div className="flex items-center gap-1">
            {Array.from({ length: 10 }, (_, i) => (
              <span
                key={i}
                className={cn("w-3 h-3 rounded-[3px] animate-[pop_300ms_ease-out_both]", i < 8 ? "bg-accent" : "bg-ink-200")}
                style={{ animationDelay: `${150 + i * 60}ms` }}
              />
            ))}
            <span className="ml-2 text-sm font-sans font-semibold text-ink-950 tabular-nums">8/10</span>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs font-sans text-ink-500 border border-ink-200 rounded-full px-2.5 py-1">
          <Mic className="w-3.5 h-3.5 text-accent" strokeWidth={2} aria-hidden /> voice · 1m 42s
        </span>
      </Stagger>
      <Stagger i={1}>
        <Label>Expected points</Label>
        <ul className="space-y-1.5">
          {points.map((p) => (
            <li key={p.text} className="flex items-center gap-2 text-sm font-serif text-ink-800">
              <span
                className={cn(
                  "inline-flex items-center justify-center w-[18px] h-[18px] rounded-full shrink-0",
                  p.ok ? "bg-success-soft text-success" : "border border-dashed border-ink-300"
                )}
              >
                {p.ok && <Check className="w-3 h-3" strokeWidth={3} aria-hidden />}
              </span>
              <span className={p.ok ? "" : "text-ink-500"}>{p.text}</span>
            </li>
          ))}
        </ul>
      </Stagger>
      <Stagger i={2} className="border-l-2 border-accent pl-3">
        <p className="text-[11px] font-sans font-semibold text-accent uppercase tracking-widest mb-0.5">Follow-up</p>
        <p className="text-sm font-serif text-ink-800">How would you stop the bundle from growing again after you fix it?</p>
      </Stagger>
    </div>
  );
}

function SchedulePane() {
  const days = [
    { day: 1, focus: "Company & role", done: true },
    { day: 2, focus: "React performance deep-dive", done: true },
    { day: 3, focus: "Behavioural stories", today: true },
    { day: 4, focus: "System design practice" },
    { day: 5, focus: "Mock interview & review" },
  ];
  return (
    <ul className="space-y-2">
      {days.map((d, i) => (
        <Stagger
          key={d.day}
          i={i}
          className={cn(
            "flex items-center gap-3 border rounded-lg px-3 py-2.5",
            d.today ? "border-accent/50 ring-1 ring-accent/20" : "border-ink-200"
          )}
        >
          <span
            className={cn(
              "inline-flex items-center justify-center w-5 h-5 rounded-[5px] border shrink-0",
              d.done ? "bg-success border-success text-surface" : "border-ink-300"
            )}
          >
            {d.done && <Check className="w-3.5 h-3.5" strokeWidth={3} aria-hidden />}
          </span>
          <span className={cn("text-sm font-sans", d.done ? "text-ink-500 line-through decoration-ink-300" : "text-ink-950")}>
            Day {d.day} · <span className="text-ink-600">{d.focus}</span>
          </span>
          {d.today && (
            <span className="ml-auto text-[10px] font-sans font-semibold uppercase tracking-widest bg-accent-soft text-accent-ink border border-accent/30 rounded-sm px-1.5 py-0.5">
              Today
            </span>
          )}
        </Stagger>
      ))}
    </ul>
  );
}
