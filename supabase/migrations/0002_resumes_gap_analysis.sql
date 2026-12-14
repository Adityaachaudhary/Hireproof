-- 0002_resumes_gap_analysis.sql
-- Resume-to-job gap analysis (docs/features/resume-gap-analysis.md).
--   * resumes: a user's saved resumes (extracted TEXT only — files are never stored)
--   * kits.gap_analysis: the latest fit analysis for a kit, kept outside
--     kit_data so Appendix A is unchanged and builder autosave can't clobber it.
-- Safe to re-run.

create table if not exists public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  file_name text check (file_name is null or char_length(file_name) <= 255),
  text text not null check (char_length(text) between 1 and 30000),
  created_at timestamptz not null default now()
);

create index if not exists resumes_user_id_idx on public.resumes (user_id, created_at desc);

alter table public.resumes enable row level security;

drop policy if exists "resumes_select_own" on public.resumes;
create policy "resumes_select_own" on public.resumes
  for select using (auth.uid() = user_id);

drop policy if exists "resumes_insert_own" on public.resumes;
create policy "resumes_insert_own" on public.resumes
  for insert with check (auth.uid() = user_id);

drop policy if exists "resumes_update_own" on public.resumes;
create policy "resumes_update_own" on public.resumes
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "resumes_delete_own" on public.resumes;
create policy "resumes_delete_own" on public.resumes
  for delete using (auth.uid() = user_id);

-- Nullable, additive: existing kits are unaffected.
alter table public.kits add column if not exists gap_analysis jsonb;
