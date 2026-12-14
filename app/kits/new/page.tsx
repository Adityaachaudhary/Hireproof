"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatar } from "@/components/NavbarAvatar";
import { Button, Spinner } from "@/components/ui/Button";
import { Input, Label, Textarea, FieldError } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import { takeDraft } from "@/lib/ui/draft";

interface BatchCaseInput {
  jd: string;
  company_url: string;
  days: number;
}

interface CreateResult {
  id: string;
  status: string;
  deduped: boolean;
  validationError?: string;
}

const DAY_PRESETS = [3, 5, 7, 14];
const JD_SHORT_THRESHOLD = 300;

const EXAMPLE_JD = `Senior Full-Stack Engineer

About the role
We're looking for a Senior Full-Stack Engineer to join our product team and help build the next generation of our collaboration platform. You'll own features end to end, from database schema to polished UI.

What you'll do
- Design, build and ship features across our React/TypeScript frontend and Node.js backend
- Design APIs and data models in PostgreSQL that scale with our growing customer base
- Improve performance, reliability and observability of our services
- Mentor other engineers through code review and pairing
- Work closely with product and design to scope and iterate on features

What we're looking for
- 5+ years of professional software engineering experience
- Strong proficiency with TypeScript, React and Node.js
- Solid experience with relational databases (PostgreSQL preferred) and SQL
- Experience designing RESTful or GraphQL APIs
- Familiarity with cloud infrastructure (AWS or GCP), CI/CD and containers
- Clear written and verbal communication; comfortable working with ambiguity

Nice to have
- Experience with real-time systems (WebSockets, CRDTs)
- Experience with Next.js and server-side rendering
- Prior experience at an early-stage startup`;

export default function NewKitPage() {
  const router = useRouter();
  const [jd, setJd] = useState("");
  const [companyUrl, setCompanyUrl] = useState("");
  const [days, setDays] = useState(5);
  const [batchCases, setBatchCases] = useState<BatchCaseInput[] | null>(null);
  const [showBatch, setShowBatch] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [dupKitId, setDupKitId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Prefill from a hand-off (e.g. "Edit inputs" on a failed kit).
  useEffect(() => {
    const draft = takeDraft();
    if (draft) {
      setJd(draft.jd);
      setCompanyUrl(draft.company_url);
      setDays(draft.days);
    }
  }, []);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(undefined);
    setBatchCases(null);
    const file = e.target.files?.[0];
    setFileName(file?.name ?? null);
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("File must contain a JSON array.");
      const cases: BatchCaseInput[] = parsed.map((c, idx) => {
        if (!c.jd || !c.company_url || !c.days) {
          throw new Error(`Entry ${idx + 1} is missing jd, company_url, or days.`);
        }
        return { jd: String(c.jd), company_url: String(c.company_url), days: Number(c.days) };
      });
      setBatchCases(cases);
    } catch (err) {
      setFileError(err instanceof Error ? err.message : "Couldn't read that file.");
    }
    // Allow re-selecting the same file after clearing.
    e.target.value = "";
  }

  function clearBatch() {
    setBatchCases(null);
    setFileName(null);
    setFileError(undefined);
  }

  async function postCases(cases: BatchCaseInput[]) {
    const res = await fetch("/api/kits", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cases }),
    });
    const data = await res.json();
    return { res, data };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(undefined);
    setDupKitId(null);
    setSubmitting(true);

    try {
      const cases = batchCases ?? [{ jd, company_url: companyUrl, days }];
      let { res, data } = await postCases(cases);
      if (!res.ok) {
        setSubmitError(data?.error?.message ?? "Something went wrong creating your kit(s).");
        return;
      }

      const single: CreateResult | undefined = cases.length === 1 ? data.results?.[0] : undefined;

      // Duplicate and still good — show a banner instead of silently redirecting.
      if (single?.deduped && single.status !== "failed" && single.id) {
        setDupKitId(single.id);
        return;
      }

      // Resubmitting inputs whose earlier kit *failed* — replace it with a fresh run.
      if (single?.deduped && single.status === "failed" && single.id) {
        const del = await fetch(`/api/kits/${single.id}`, { method: "DELETE" });
        if (del.ok) {
          ({ res, data } = await postCases(cases));
          if (!res.ok) {
            setSubmitError(data?.error?.message ?? "Something went wrong creating your kit.");
            return;
          }
        }
      }

      const results: CreateResult[] = data.results ?? [];
      const firstOk = results.find((r) => r.id);
      if (firstOk) {
        router.push(cases.length > 1 ? "/dashboard" : `/kits/${firstOk.id}`);
      } else {
        const reason = results.find((r) => r.validationError)?.validationError;
        setSubmitError(reason ?? "None of the submitted cases could be created.");
      }
    } catch {
      setSubmitError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const jdChars = jd.trim().length;
  const jdWords = jd.trim() ? jd.trim().split(/\s+/).length : 0;

  return (
    <AppShell activeLabel="new" navSlot={<NavbarAvatar />}>
      <div className="max-w-3xl">
        <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950 mb-1">New kit</h1>
        <p className="text-sm text-ink-600 font-serif mb-6">
          Paste a job description and the company&apos;s website. We&apos;ll research the company and build your
          question bank, flashcards and study plan.
        </p>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Panel className={`overflow-hidden transition-opacity ${batchCases ? "opacity-50" : ""}`}>
            {/* Step 1: JD */}
            <div className="p-5 border-b border-ink-100">
              <div className="flex items-center justify-between gap-3 mb-1.5">
                <Label htmlFor="jd">
                  <span className="font-mono text-ink-400 mr-2">01</span>Job description
                </Label>
                {!batchCases && (
                  <button
                    type="button"
                    onClick={() => setJd(EXAMPLE_JD)}
                    className="text-xs font-sans text-ink-600 hover:text-ink-950 underline underline-offset-2 mb-1.5"
                  >
                    Use an example
                  </button>
                )}
              </div>
              <Textarea
                id="jd"
                value={jd}
                onChange={(e) => setJd(e.target.value)}
                placeholder="Paste the full job posting text here — responsibilities, requirements, nice-to-haves…"
                disabled={!!batchCases}
                required={!batchCases}
                className="font-serif min-h-[220px] leading-relaxed"
              />
              <div className="mt-1.5 flex items-center justify-between text-xs font-mono text-ink-500">
                <span>
                  {jdChars > 0 && jdChars < JD_SHORT_THRESHOLD
                    ? "Short description — the more detail you paste, the better the questions."
                    : "Tip: include requirements and responsibilities."}
                </span>
                <span className="tabular-nums shrink-0 ml-3">
                  {jdWords} words · {jdChars.toLocaleString()} chars
                </span>
              </div>
            </div>

            {/* Step 2 + 3 */}
            <div className="p-5 grid grid-cols-1 sm:grid-cols-5 gap-5">
              <div className="sm:col-span-3">
                <Label htmlFor="companyUrl">
                  <span className="font-mono text-ink-400 mr-2">02</span>Company website
                </Label>
                <Input
                  id="companyUrl"
                  type="url"
                  value={companyUrl}
                  onChange={(e) => setCompanyUrl(e.target.value)}
                  placeholder="https://acme.example.com"
                  disabled={!!batchCases}
                  required={!batchCases}
                />
                <p className="mt-1.5 text-xs text-ink-500 font-serif">The homepage is fine — we find careers pages ourselves.</p>
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="days">
                  <span className="font-mono text-ink-400 mr-2">03</span>Days until interview
                </Label>
                <Input
                  id="days"
                  type="number"
                  min={1}
                  max={90}
                  value={days}
                  onChange={(e) => setDays(Number(e.target.value))}
                  disabled={!!batchCases}
                  required={!batchCases}
                />
                <div className="mt-2 flex gap-1.5">
                  {DAY_PRESETS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={!!batchCases}
                      onClick={() => setDays(d)}
                      className={`text-xs font-mono px-2 py-1 rounded-sm border transition-colors disabled:opacity-40 ${
                        days === d
                          ? "bg-accent text-accent-fg border-accent"
                          : "border-ink-300 text-ink-600 hover:border-ink-400 hover:text-ink-950"
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Panel>

          {/* Advanced: batch upload */}
          <div className="border border-ink-200 rounded bg-surface">
            <button
              type="button"
              onClick={() => setShowBatch((s) => !s)}
              aria-expanded={showBatch || !!batchCases}
              className="w-full flex items-center justify-between px-5 py-3 text-sm font-sans text-ink-700 hover:text-ink-950"
            >
              <span>
                <span className="font-medium">Advanced:</span> prep for several roles at once
              </span>
              <span
                aria-hidden
                className={`text-xs transition-transform ${showBatch || batchCases ? "rotate-180" : ""}`}
              >
                ▾
              </span>
            </button>

            {(showBatch || batchCases) && (
              <div className="px-5 pb-5 border-t border-ink-100 pt-4 animate-fade-up">
                <p className="text-xs text-ink-500 mb-3 font-serif">
                  Upload a JSON file containing an array of{" "}
                  <code className="font-mono bg-ink-100 px-1 rounded-sm">{`{ "jd", "company_url", "days" }`}</code>{" "}
                  objects (max 20). The form above is disabled while a file is loaded.
                </p>
                <label className="flex items-center gap-3 border border-dashed border-ink-300 rounded px-4 py-3 cursor-pointer hover:border-ink-400 transition-colors">
                  <span className="text-xs font-sans font-medium border border-ink-300 rounded-sm px-2 py-1 bg-paper">
                    Choose file
                  </span>
                  <span className="text-sm font-mono text-ink-600 truncate">{fileName ?? "No file selected"}</span>
                  <input type="file" accept="application/json" onChange={handleFileUpload} className="sr-only" />
                </label>
                {fileError && <FieldError>{fileError}</FieldError>}
                {batchCases && (
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <p className="text-sm text-ink-700 font-mono">● {batchCases.length} case(s) loaded</p>
                    <button type="button" onClick={clearBatch} className="text-xs underline text-ink-600 hover:text-ink-950">
                      Clear file and go back to one role
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {dupKitId && (
            <div className="flex items-start gap-3 border border-ink-300 rounded px-4 py-3 bg-surface text-sm font-sans">
              <span aria-hidden className="font-mono text-ink-400 mt-px">○</span>
              <p className="flex-1 text-ink-800">
                We already have a kit for this job description and company.{" "}
                <Link href={`/kits/${dupKitId}`} className="underline underline-offset-2 font-medium text-ink-950 hover:opacity-70">
                  Open existing kit →
                </Link>
              </p>
              <button
                type="button"
                onClick={() => setDupKitId(null)}
                aria-label="Dismiss"
                className="text-ink-400 hover:text-ink-950 text-xs"
              >
                ✕
              </button>
            </div>
          )}

          <FieldError>{submitError}</FieldError>

          <div className="flex items-center gap-4">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting && <Spinner />}
              {submitting ? "Starting…" : batchCases ? `Create ${batchCases.length} kits` : "Create kit →"}
            </Button>
            <p className="text-xs font-mono text-ink-500">Takes about 1–2 minutes.</p>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
