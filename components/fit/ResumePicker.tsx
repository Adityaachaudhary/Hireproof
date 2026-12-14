"use client";

import { useState } from "react";
import type { ResumeSummary } from "@/types/gap";
import { Button, Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";

/**
 * Choose a saved resume, upload a new one (PDF/DOCX), or paste text.
 * Saved resumes live on the user's profile and are reused across kits.
 */
export function ResumePicker({
  resumes,
  selectedId,
  onSelect,
  onAdded,
  onDeleted,
}: {
  resumes: ResumeSummary[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAdded: (resume: ResumeSummary) => void;
  onDeleted: (id: string) => void;
}) {
  const toast = useToast();
  const [mode, setMode] = useState<"list" | "paste">("list");
  const [uploading, setUploading] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteLabel, setPasteLabel] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  async function save(request: Promise<Response>) {
    setUploading(true);
    try {
      const res = await request;
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.resume) {
        toast.show(data?.error?.message ?? "Couldn't save that resume.", "error");
        return false;
      }
      onAdded(data.resume as ResumeSummary);
      toast.show("Resume saved.", "success");
      return true;
    } catch {
      toast.show("Network error — please try again.", "error");
      return false;
    } finally {
      setUploading(false);
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.show("That file is over 5 MB.", "error");
      return;
    }
    const form = new FormData();
    form.append("file", file);
    await save(fetch("/api/resumes", { method: "POST", body: form }));
  }

  async function handlePaste() {
    const ok = await save(
      fetch("/api/resumes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pasteText, label: pasteLabel }),
      })
    );
    if (ok) {
      setPasteText("");
      setPasteLabel("");
      setMode("list");
    }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch(`/api/resumes/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      onDeleted(id);
      toast.show("Resume deleted.", "success");
    } catch {
      toast.show("Couldn't delete that resume.", "error");
    } finally {
      setConfirmDelete(null);
    }
  }

  return (
    <div>
      {resumes.length > 0 && mode === "list" && (
        <ul className="space-y-2 mb-4" role="radiogroup" aria-label="Saved resumes">
          {resumes.map((r) => {
            const selected = r.id === selectedId;
            return (
              <li
                key={r.id}
                className={`flex items-center gap-3 border rounded px-3 py-2.5 transition-colors ${
                  selected ? "border-accent bg-accent-soft" : "border-ink-200 hover:border-ink-300"
                }`}
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelect(r.id)}
                  className="flex items-center gap-3 flex-1 min-w-0 text-left"
                >
                  <span
                    className={`w-4 h-4 shrink-0 rounded-full border flex items-center justify-center ${
                      selected ? "border-accent" : "border-ink-300"
                    }`}
                    aria-hidden
                  >
                    {selected && <span className="w-2 h-2 rounded-full bg-accent" />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-sans font-medium text-ink-950 truncate">{r.label}</span>
                    <span className="block text-[11px] font-mono text-ink-500 truncate">
                      {r.file_name ?? "pasted text"} · {r.chars.toLocaleString()} chars ·{" "}
                      {new Date(r.created_at).toLocaleDateString()}
                    </span>
                  </span>
                </button>
                {confirmDelete === r.id ? (
                  <span className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleDelete(r.id)}
                      className="text-xs font-sans font-medium text-ink-950 px-1.5 hover:underline"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="text-xs font-sans text-ink-500 px-1.5 hover:text-ink-950"
                    >
                      Cancel
                    </button>
                  </span>
                ) : (
                  <button
                    type="button"
                    aria-label={`Delete ${r.label}`}
                    onClick={() => setConfirmDelete(r.id)}
                    className="text-ink-400 hover:text-ink-950 hover:bg-ink-100 rounded text-xs px-1.5 py-0.5 shrink-0"
                  >
                    ✕
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {mode === "list" ? (
        <div className="flex flex-wrap items-center gap-2">
          <label
            className={`inline-flex items-center gap-2 text-sm font-sans font-medium px-3 py-1.5 rounded border border-ink-300 bg-surface hover:border-ink-400 cursor-pointer transition-colors ${
              uploading ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            {uploading ? <Spinner className="w-3 h-3" /> : <span aria-hidden>↑</span>}
            {uploading ? "Reading resume…" : "Upload PDF or DOCX"}
            <input
              type="file"
              accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFile}
              className="sr-only"
              disabled={uploading}
            />
          </label>
          <Button size="sm" variant="ghost" onClick={() => setMode("paste")} disabled={uploading}>
            Paste text instead
          </Button>
        </div>
      ) : (
        <div className="space-y-3 animate-fade-up">
          <input
            type="text"
            value={pasteLabel}
            onChange={(e) => setPasteLabel(e.target.value)}
            placeholder="Label (e.g. Backend resume 2026)"
            aria-label="Resume label"
            className="w-full bg-surface border border-ink-300 rounded px-3 py-2 text-sm font-sans focus-visible:border-accent focus-visible:outline-none"
          />
          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste the full text of your resume…"
            aria-label="Resume text"
            rows={10}
            className="w-full bg-surface border border-ink-300 rounded px-3 py-2 text-sm font-serif leading-relaxed focus-visible:border-accent focus-visible:outline-none resize-y"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-mono text-ink-500">{pasteText.trim().length.toLocaleString()} chars</span>
            <div className="flex gap-2">
              <Button size="sm" variant="ghost" onClick={() => setMode("list")} disabled={uploading}>
                Cancel
              </Button>
              <Button size="sm" onClick={handlePaste} disabled={uploading || pasteText.trim().length < 200}>
                {uploading && <Spinner className="w-3 h-3" />}
                Save resume
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
