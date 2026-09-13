"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatar } from "@/components/NavbarAvatar";
import { Button } from "@/components/ui/Button";
import { Input, Label, Textarea, FieldError } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";

interface BatchCaseInput {
  jd: string;
  company_url: string;
  days: number;
}

export default function NewKitPage() {
  const router = useRouter();
  const [jd, setJd] = useState("");
  const [companyUrl, setCompanyUrl] = useState("");
  const [days, setDays] = useState(5);
  const [batchCases, setBatchCases] = useState<BatchCaseInput[] | null>(null);
  const [fileError, setFileError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | undefined>();
  const [submitting, setSubmitting] = useState(false);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    setFileError(undefined);
    setBatchCases(null);
    const file = e.target.files?.[0];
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
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(undefined);
    setSubmitting(true);

    try {
      const cases = batchCases ?? [{ jd, company_url: companyUrl, days }];
      const res = await fetch("/api/kits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cases }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSubmitError(data?.error?.message ?? "Something went wrong creating your kit(s).");
        return;
      }
      const firstOk = data.results?.find((r: { id: string }) => r.id);
      if (firstOk) {
        router.push(cases.length > 1 ? "/dashboard" : `/kits/${firstOk.id}`);
      } else {
        setSubmitError("None of the submitted cases could be created.");
      }
    } catch {
      setSubmitError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AppShell activeLabel="new" navSlot={<NavbarAvatar />}>
      <h1 className="font-sans text-2xl font-semibold text-ink-950 mb-1">New kit</h1>
      <p className="text-sm text-ink-600 font-serif mb-6">
        Paste a job description and a company URL, or upload a file to prep for several roles at once.
      </p>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Panel className="p-5">
          <div className="mb-4">
            <Label htmlFor="jd">Job description</Label>
            <Textarea
              id="jd"
              value={jd}
              onChange={(e) => setJd(e.target.value)}
              placeholder="Paste the full job posting text here…"
              disabled={!!batchCases}
              required={!batchCases}
              className="font-serif"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <Label htmlFor="companyUrl">Company website</Label>
              <Input
                id="companyUrl"
                type="url"
                value={companyUrl}
                onChange={(e) => setCompanyUrl(e.target.value)}
                placeholder="https://acme.example.com"
                disabled={!!batchCases}
                required={!batchCases}
              />
            </div>
            <div>
              <Label htmlFor="days">Days until interview</Label>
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
            </div>
          </div>
        </Panel>

        <Panel className="p-5">
          <p className="font-sans text-sm font-medium text-ink-950 mb-1">
            Or prep for multiple roles at once
          </p>
          <p className="text-xs text-ink-500 mb-3">
            Upload a JSON file: an array of {`{ jd, company_url, days }`} objects.
          </p>
          <input
            type="file"
            accept="application/json"
            onChange={handleFileUpload}
            className="text-sm font-sans"
          />
          {fileError && <FieldError>{fileError}</FieldError>}
          {batchCases && (
            <p className="text-sm text-ink-700 mt-2 font-mono">
              {batchCases.length} case(s) loaded — the fields above are disabled while a file is loaded.
            </p>
          )}
          {batchCases && (
            <button
              type="button"
              onClick={() => setBatchCases(null)}
              className="text-xs underline text-ink-600 mt-2"
            >
              Clear file and go back to pasting one role
            </button>
          )}
        </Panel>

        <FieldError>{submitError}</FieldError>

        <Button type="submit" disabled={submitting}>
          {submitting ? "Starting…" : batchCases ? `Create ${batchCases.length} kits` : "Create kit"}
        </Button>
      </form>
    </AppShell>
  );
}
