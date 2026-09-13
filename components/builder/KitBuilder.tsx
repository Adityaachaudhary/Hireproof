"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Kit, Question } from "@/types/kit";
import { Panel } from "@/components/ui/Panel";
import { Button } from "@/components/ui/Button";
import { updateCompanyBrief } from "@/lib/builder/kitEdits";
import { QuestionsPanel } from "@/components/builder/QuestionsPanel";
import { FlashcardsPanel } from "@/components/builder/FlashcardsPanel";
import { ScheduleView, RoleRequirementsView } from "@/components/builder/ScheduleAndRole";

type Tab = "brief" | "role" | "questions" | "flashcards" | "schedule";
const TABS: { id: Tab; label: string }[] = [
  { id: "brief", label: "Company brief" },
  { id: "role", label: "Role & requirements" },
  { id: "questions", label: "Questions" },
  { id: "flashcards", label: "Flashcards" },
  { id: "schedule", label: "Schedule" },
];

const SAVE_DEBOUNCE_MS = 1000;

export function KitBuilder({ kitId, initialKit, days }: { kitId: string; initialKit: Kit; days: number }) {
  const [kit, setKit] = useState<Kit>(initialKit);
  const [activeTab, setActiveTab] = useState<Tab>("brief");
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [regeneratingSection, setRegeneratingSection] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isFirstRender = useRef(true);

  const persist = useCallback(async (kitToSave: Kit) => {
    setSaveState("saving");
    try {
      const res = await fetch(`/api/kits/${kitId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kit_data: kitToSave }),
      });
      setSaveState(res.ok ? "saved" : "error");
    } catch {
      setSaveState("error");
    }
  }, [kitId]);

  // Debounced autosave — keeps typing feeling immediate (local state updates
  // instantly) while avoiding a network round-trip on every keystroke
  // (Section 12: "feel immediate rather than round-tripping for every keystroke").
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => persist(kit), SAVE_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [kit, persist]);

  async function handleRegenerate(section: "company_brief" | "schedule" | Question["category"]) {
    setRegeneratingSection(section);
    try {
      const res = await fetch(`/api/kits/${kitId}/regenerate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section }),
      });
      const data = await res.json();
      if (res.ok && data.kit_data) {
        setKit(data.kit_data);
        setSaveState("saved"); // regenerate persists server-side already
      }
    } finally {
      setRegeneratingSection(null);
    }
  }

  return (
    <div>
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <h1 className="font-sans text-2xl font-semibold text-ink-950">{kit.role.title}</h1>
          <p className="text-sm text-ink-600 font-serif">{kit.source.company}</p>
        </div>
        <div className="flex items-center gap-3">
          <SaveIndicator state={saveState} />
          <a href={`/kits/${kitId}/practice`}>
            <Button size="sm">Practice mode</Button>
          </a>
        </div>
      </div>

      <div className="flex flex-wrap gap-1 mb-6 border-b border-ink-200">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`text-sm font-sans px-3 py-2 -mb-px border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-ink-950 text-ink-950 font-medium"
                : "border-transparent text-ink-500 hover:text-ink-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "brief" && (
        <div>
          <div className="flex justify-end mb-3">
            <Button
              size="sm"
              variant="ghost"
              disabled={regeneratingSection === "company_brief"}
              onClick={() => handleRegenerate("company_brief")}
            >
              {regeneratingSection === "company_brief" ? "Regenerating…" : "Regenerate brief"}
            </Button>
          </div>
          <Panel className="p-5 space-y-4">
            <div>
              <label className="block text-xs font-sans text-ink-500 mb-1">Summary</label>
              <textarea
                value={kit.company_brief.summary}
                onChange={(e) => setKit(updateCompanyBrief(kit, { summary: e.target.value }))}
                className="w-full font-serif text-sm text-ink-950 border border-ink-200 rounded p-3 resize-y focus-visible:border-ink-950 focus-visible:outline-none"
                rows={6}
              />
            </div>
            <div>
              <label className="block text-xs font-sans text-ink-500 mb-1">What they do</label>
              <textarea
                value={kit.company_brief.what_they_do}
                onChange={(e) => setKit(updateCompanyBrief(kit, { what_they_do: e.target.value }))}
                className="w-full font-serif text-sm text-ink-950 border border-ink-200 rounded p-3 resize-y focus-visible:border-ink-950 focus-visible:outline-none"
                rows={6}
              />
            </div>
            {kit.company_brief.sources.length > 0 && (
              <div>
                <p className="text-xs font-sans text-ink-500 mb-1">Sources</p>
                <ul className="text-xs font-mono text-ink-500 space-y-0.5">
                  {kit.company_brief.sources.map((s) => (
                    <li key={s} className="truncate">{s}</li>
                  ))}
                </ul>
              </div>
            )}
          </Panel>
        </div>
      )}

      {activeTab === "role" && <RoleRequirementsView kit={kit} />}

      {activeTab === "questions" && (
        <QuestionsPanel
          kit={kit}
          onChange={setKit}
          onRegenerate={handleRegenerate}
          regeneratingSection={regeneratingSection}
        />
      )}

      {activeTab === "flashcards" && <FlashcardsPanel kit={kit} onChange={setKit} />}

      {activeTab === "schedule" && (
        <div>
          <div className="flex justify-end mb-3">
            <Button
              size="sm"
              variant="ghost"
              disabled={regeneratingSection === "schedule"}
              onClick={() => handleRegenerate("schedule")}
            >
              {regeneratingSection === "schedule" ? "Regenerating…" : "Regenerate schedule"}
            </Button>
          </div>
          <p className="text-xs text-ink-500 font-mono mb-3">{days} day(s) requested</p>
          <ScheduleView kit={kit} />
        </div>
      )}
    </div>
  );
}

function SaveIndicator({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  if (state === "idle") return null;
  const label = state === "saving" ? "Saving…" : state === "saved" ? "Saved" : "Couldn't save";
  return <span className="text-xs font-mono text-ink-500">{label}</span>;
}
