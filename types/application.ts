import { z } from "zod";

/**
 * Application tracker (docs/features/application-tracker.md).
 * Each kit is one job application; its stage lives in kits.app_* columns.
 */

export const STAGES = ["saved", "applied", "screening", "interviewing", "offer", "rejected", "withdrawn"] as const;
export type Stage = (typeof STAGES)[number];

/** Board columns, in pipeline order. */
export const OPEN_STAGES: readonly Stage[] = ["saved", "applied", "screening", "interviewing", "offer"];
/** Shown in a separate "Closed" column. */
export const CLOSED_STAGES: readonly Stage[] = ["rejected", "withdrawn"];

export const STAGE_LABEL: Record<Stage, string> = {
  saved: "Saved",
  applied: "Applied",
  screening: "Screening",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
};

/** Progress shown with glyphs, never colour (grayscale design). */
export const STAGE_GLYPH: Record<Stage, string> = {
  saved: "○",
  applied: "◔",
  screening: "◑",
  interviewing: "◕",
  offer: "●",
  rejected: "✕",
  withdrawn: "–",
};

export const MAX_NOTES_CHARS = 2000;
export const MAX_HISTORY = 30;

export const StageSchema = z.enum(STAGES);

export const StageEventSchema = z.object({
  stage: StageSchema,
  at: z.string(),
});
export type StageEvent = z.infer<typeof StageEventSchema>;

/** PATCH /api/kits/[id]/application. Every field optional; at least one required. */
export const ApplicationPatchSchema = z
  .object({
    stage: StageSchema.optional(),
    applied_on: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date like 2026-12-31.")
      .nullable()
      .optional(),
    notes: z.string().max(MAX_NOTES_CHARS, `Notes can be at most ${MAX_NOTES_CHARS} characters.`).optional(),
  })
  .refine((p) => p.stage !== undefined || p.applied_on !== undefined || p.notes !== undefined, {
    message: "Nothing to update.",
  });
export type ApplicationPatch = z.infer<typeof ApplicationPatchSchema>;

/** The application part of a kit row. */
export interface ApplicationInfo {
  stage: Stage;
  stage_changed_at: string | null;
  applied_on: string | null;
  notes: string;
  history: StageEvent[];
}

export const DEFAULT_APPLICATION: ApplicationInfo = {
  stage: "saved",
  stage_changed_at: null,
  applied_on: null,
  notes: "",
  history: [],
};

/** Reads the app_* columns of a kits row; tolerant of missing columns (migration not applied). */
export function applicationFromRow(row: Record<string, unknown>): ApplicationInfo {
  const stage = StageSchema.safeParse(row.app_stage);
  const history = z.array(StageEventSchema).safeParse(row.app_history);
  return {
    stage: stage.success ? stage.data : "saved",
    stage_changed_at: typeof row.app_stage_changed_at === "string" ? row.app_stage_changed_at : null,
    applied_on: typeof row.app_applied_on === "string" ? row.app_applied_on : null,
    notes: typeof row.app_notes === "string" ? row.app_notes : "",
    history: history.success ? history.data : [],
  };
}
