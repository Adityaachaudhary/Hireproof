/**
 * Detects "table/column doesn't exist" errors from Supabase, so routes can
 * tell the developer to apply a migration instead of a generic 500.
 */
export function isMissingSchemaError(error: { code?: string } | null | undefined): boolean {
  return Boolean(error?.code && ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code));
}

export const GAP_MIGRATION_MESSAGE =
  "Resume storage isn't set up yet — apply supabase/migrations/0002_resumes_gap_analysis.sql to your Supabase project.";

export const STORY_MIGRATION_MESSAGE =
  "The story bank isn't set up yet — apply supabase/migrations/0003_story_bank.sql to your Supabase project.";

export const PRACTICE_MIGRATION_MESSAGE =
  "The daily practice loop isn't set up yet — apply supabase/migrations/0004_daily_practice_loop.sql to your Supabase project.";

export const TRACKER_MIGRATION_MESSAGE =
  "The application tracker isn't set up yet — apply supabase/migrations/0007_application_tracker.sql to your Supabase project.";

export const MOCK_MIGRATION_MESSAGE =
  "Mock interviews aren't set up yet — apply supabase/migrations/0005_mock_interviews.sql to your Supabase project.";
