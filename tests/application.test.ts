import { describe, it, expect } from "vitest";
import { buildApplicationUpdate, daysSince, summarizePipeline } from "@/lib/application/tracker";
import {
  ApplicationPatchSchema,
  DEFAULT_APPLICATION,
  MAX_HISTORY,
  applicationFromRow,
  type ApplicationInfo,
  type Stage,
} from "@/types/application";

const NOW = "2026-12-14T10:00:00.000Z";

function app(stage: Stage, history: Stage[] = [], extra: Partial<ApplicationInfo> = {}): ApplicationInfo {
  return {
    ...DEFAULT_APPLICATION,
    stage,
    history: history.map((s, i) => ({ stage: s, at: `2026-12-0${i + 1}T00:00:00.000Z` })),
    ...extra,
  };
}

describe("buildApplicationUpdate", () => {
  it("records a stage change with a timestamp and history entry", () => {
    const u = buildApplicationUpdate(app("saved"), { stage: "applied" }, NOW, "2026-12-14");
    expect(u.app_stage).toBe("applied");
    expect(u.app_stage_changed_at).toBe(NOW);
    expect(u.app_history).toEqual([{ stage: "applied", at: NOW }]);
  });

  it("fills applied_on with the user's local day on the first move out of saved", () => {
    expect(buildApplicationUpdate(app("saved"), { stage: "applied" }, NOW, "2026-12-14").app_applied_on).toBe("2026-12-14");
  });

  it("keeps an existing applied_on", () => {
    const u = buildApplicationUpdate(app("applied", [], { applied_on: "2026-12-01" }), { stage: "screening" }, NOW, "2026-12-14");
    expect(u.app_applied_on).toBeUndefined();
  });

  it("an explicit applied_on wins over the automatic one", () => {
    const u = buildApplicationUpdate(app("saved"), { stage: "applied", applied_on: "2026-12-10" }, NOW, "2026-12-14");
    expect(u.app_applied_on).toBe("2026-12-10");
  });

  it("does not fill applied_on when moving back to saved or without a local day", () => {
    expect(buildApplicationUpdate(app("applied"), { stage: "saved" }, NOW, "2026-12-14").app_applied_on).toBeUndefined();
    expect(buildApplicationUpdate(app("saved"), { stage: "applied" }, NOW).app_applied_on).toBeUndefined();
  });

  it("is a no-op for the same stage", () => {
    expect(buildApplicationUpdate(app("applied"), { stage: "applied" }, NOW, "2026-12-14")).toEqual({});
  });

  it("caps the history", () => {
    const long = app("applied", Array.from({ length: MAX_HISTORY }, () => "applied" as Stage));
    const u = buildApplicationUpdate(long, { stage: "screening" }, NOW);
    expect(u.app_history).toHaveLength(MAX_HISTORY);
    expect(u.app_history?.at(-1)).toEqual({ stage: "screening", at: NOW });
  });

  it("trims notes and allows clearing applied_on", () => {
    const u = buildApplicationUpdate(app("applied"), { notes: "  call Priya  ", applied_on: null }, NOW);
    expect(u).toEqual({ app_notes: "call Priya", app_applied_on: null });
  });
});

describe("ApplicationPatchSchema", () => {
  it("rejects unknown stages, bad dates, long notes and empty patches", () => {
    expect(ApplicationPatchSchema.safeParse({ stage: "hired" }).success).toBe(false);
    expect(ApplicationPatchSchema.safeParse({ applied_on: "14/12/2026" }).success).toBe(false);
    expect(ApplicationPatchSchema.safeParse({ notes: "x".repeat(2001) }).success).toBe(false);
    expect(ApplicationPatchSchema.safeParse({}).success).toBe(false);
  });

  it("accepts a valid patch", () => {
    expect(ApplicationPatchSchema.safeParse({ stage: "offer", applied_on: null, notes: "" }).success).toBe(true);
  });
});

describe("applicationFromRow", () => {
  it("defaults when columns are missing or malformed", () => {
    expect(applicationFromRow({})).toEqual(DEFAULT_APPLICATION);
    expect(applicationFromRow({ app_stage: "nope", app_history: "bad" }).stage).toBe("saved");
  });

  it("reads stored values", () => {
    const a = applicationFromRow({
      app_stage: "interviewing",
      app_stage_changed_at: NOW,
      app_applied_on: "2026-12-01",
      app_notes: "n",
      app_history: [{ stage: "applied", at: NOW }],
    });
    expect(a).toEqual({
      stage: "interviewing",
      stage_changed_at: NOW,
      applied_on: "2026-12-01",
      notes: "n",
      history: [{ stage: "applied", at: NOW }],
    });
  });
});

describe("summarizePipeline", () => {
  it("counts active, applied, interviewing, offers and response rate", () => {
    const s = summarizePipeline([
      app("saved"),
      app("applied", ["applied"]),
      app("interviewing", ["applied", "screening", "interviewing"]),
      app("offer", ["applied", "interviewing", "offer"]),
      app("rejected", ["applied", "rejected"]), // a rejection is a reply
      app("withdrawn", ["withdrawn"]), // never sent: ignored for the rate
    ]);
    expect(s).toEqual({ total: 6, active: 4, applied: 4, interviewing: 1, offers: 1, responseRate: 75 });
  });

  it("counts an application withdrawn after a screen as sent and replied", () => {
    const s = summarizePipeline([app("withdrawn", ["applied", "screening", "withdrawn"])]);
    expect(s.applied).toBe(1);
    expect(s.responseRate).toBe(100);
  });

  it("has no response rate when nothing was sent", () => {
    expect(summarizePipeline([app("saved")]).responseRate).toBeNull();
    expect(summarizePipeline([]).total).toBe(0);
  });
});

describe("daysSince", () => {
  it("returns whole days, never negative, null for missing", () => {
    const now = new Date(NOW);
    expect(daysSince("2026-12-11T09:00:00.000Z", now)).toBe(3);
    expect(daysSince("2026-12-20T00:00:00.000Z", now)).toBe(0);
    expect(daysSince(null, now)).toBeNull();
    expect(daysSince("garbage", now)).toBeNull();
  });
});
