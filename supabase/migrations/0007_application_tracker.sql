-- 0007_application_tracker.sql
-- Application tracker (docs/features/application-tracker.md).
-- Each kit is one job application. New columns only, all with defaults, so
-- existing kits become "Saved" applications. Covered by the existing kits
-- RLS policies (auth.uid() = user_id). Safe to re-run.

alter table public.kits
  add column if not exists app_stage text not null default 'saved'
    constraint kits_app_stage_check
    check (app_stage in ('saved', 'applied', 'screening', 'interviewing', 'offer', 'rejected', 'withdrawn')),
  add column if not exists app_stage_changed_at timestamptz,
  add column if not exists app_applied_on date,
  add column if not exists app_notes text not null default ''
    constraint kits_app_notes_length check (char_length(app_notes) <= 2000),
  -- [{ "stage": "applied", "at": "2026-12-14T10:00:00Z" }, ...], capped at 30 in code.
  add column if not exists app_history jsonb not null default '[]'::jsonb
    constraint kits_app_history_array check (jsonb_typeof(app_history) = 'array');
