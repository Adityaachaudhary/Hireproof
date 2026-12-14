import {
  MAX_HISTORY,
  type ApplicationInfo,
  type ApplicationPatch,
  type Stage,
} from "@/types/application";

/** The columns a PATCH writes to kits. */
export interface ApplicationUpdate {
  app_stage?: Stage;
  app_stage_changed_at?: string;
  app_history?: ApplicationInfo["history"];
  app_applied_on?: string | null;
  app_notes?: string;
}

/**
 * Turns a validated patch into a kits update. A stage change stamps the time
 * and appends to the history (capped); the same stage again is a no-op for
 * the history. `today` (the user's local YYYY-MM-DD, sent by the browser)
 * fills applied_on the first time an application leaves "saved".
 */
export function buildApplicationUpdate(
  current: ApplicationInfo,
  patch: ApplicationPatch,
  nowIso: string,
  today?: string
): ApplicationUpdate {
  const update: ApplicationUpdate = {};

  if (patch.stage !== undefined && patch.stage !== current.stage) {
    update.app_stage = patch.stage;
    update.app_stage_changed_at = nowIso;
    update.app_history = [...current.history, { stage: patch.stage, at: nowIso }].slice(-MAX_HISTORY);
    if (patch.stage !== "saved" && !current.applied_on && patch.applied_on === undefined && today) {
      update.app_applied_on = today;
    }
  }

  if (patch.applied_on !== undefined) update.app_applied_on = patch.applied_on;
  if (patch.notes !== undefined) update.app_notes = patch.notes.trim();

  return update;
}

const RESPONDED: ReadonlySet<Stage> = new Set(["screening", "interviewing", "offer"]);

export interface PipelineSummary {
  total: number;
  /** Not yet closed (saved … offer). */
  active: number;
  /** Ever sent (stage other than saved). */
  applied: number;
  interviewing: number;
  offers: number;
  /** % of sent applications that got any reply (a screen, interview, offer, or rejection). Null when nothing sent. */
  responseRate: number | null;
}

/** Counts for the pipeline strip. Pure, so it is unit-tested. */
export function summarizePipeline(apps: Pick<ApplicationInfo, "stage" | "history">[]): PipelineSummary {
  let active = 0;
  let applied = 0;
  let responded = 0;
  let interviewing = 0;
  let offers = 0;

  for (const app of apps) {
    if (app.stage !== "rejected" && app.stage !== "withdrawn") active++;
    if (app.stage === "interviewing") interviewing++;
    if (app.stage === "offer") offers++;

    const reached = new Set<Stage>([app.stage, ...app.history.map((h) => h.stage)]);
    // Sent = reached any stage past "saved" (withdrawing a never-sent one doesn't count).
    const sent = [...reached].some((s) => s !== "saved" && s !== "withdrawn");
    if (!sent) continue;
    applied++;
    if (app.stage === "rejected" || [...reached].some((s) => RESPONDED.has(s))) responded++;
  }

  return {
    total: apps.length,
    active,
    applied,
    interviewing,
    offers,
    responseRate: applied ? Math.round((responded / applied) * 100) : null,
  };
}

/** Whole days since an ISO timestamp, for "in this stage for N days". */
export function daysSince(iso: string | null, now: Date): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / 86_400_000));
}
