"use client";

import { useState } from "react";
import { Spinner } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { StageSelect } from "@/components/application/StageSelect";
import { saveApplication } from "@/lib/application/client";
import { STAGE_LABEL, type ApplicationInfo, type Stage } from "@/types/application";

/** Application stage picker for a kit's header. One small PATCH per change; no AI calls. */
export function ApplicationControl({ kitId, initial }: { kitId: string; initial: ApplicationInfo }) {
  const toast = useToast();
  const [app, setApp] = useState(initial);
  const [saving, setSaving] = useState(false);

  async function change(stage: Stage) {
    if (stage === app.stage) return;
    const before = app;
    setApp({ ...app, stage });
    setSaving(true);
    try {
      setApp(await saveApplication(kitId, { stage }));
      toast.show(`Application moved to ${STAGE_LABEL[stage]}.`, "success");
    } catch (e) {
      setApp(before);
      toast.show((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="application-stage" className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest">
        Application
      </label>
      <StageSelect id="application-stage" value={app.stage} disabled={saving} onChange={change} />
      {saving && <Spinner className="w-3 h-3" />}
      {app.applied_on && !saving && (
        <span className="text-xs font-mono text-ink-500">applied {app.applied_on}</span>
      )}
    </div>
  );
}
