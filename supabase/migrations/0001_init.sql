-- 0001_init.sql
-- Core schema for the AI Interview Prep Kit.
-- Auth (users, sessions) is handled entirely by Supabase Auth (auth.users);
-- we only need the domain table below plus its row-level security policies.

create extension if not exists "pgcrypto";

create table if not exists public.kits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,

  -- Denormalized label for dashboard list views, derived once the kit is ready.
  title text,

  -- Generation lifecycle, surfaced directly to the frontend's progress UI
  -- (Section 2: "watch the kit being generated, with visible progress and
  -- clear failure states").
  status text not null default 'pending'
    check (status in ('pending', 'researching', 'generating', 'ready', 'failed')),
  progress_step text,      -- e.g. "Crawling company site", "Generating technical questions"
  error_message text,      -- populated only when status = 'failed'

  -- Original inputs, kept so a kit can be regenerated/re-audited later.
  input_jd text not null,
  input_company_url text not null,
  input_days integer not null check (input_days > 0),

  -- sha256(user_id + normalized jd + normalized company_url), computed in
  -- application code. Backstops duplicate-submission detection
  -- (Section 10: "the same description and company are submitted twice")
  -- alongside an application-level check-before-insert.
  dedupe_hash text,

  -- The Appendix A structure (nullable until generation completes).
  kit_data jsonb,

  -- Cached research context (company brief, discussion snippets, crawled
  -- text, role metadata) needed to regenerate a single section later
  -- without re-crawling the company site on every click. Not part of
  -- Appendix A — internal to the app only.
  generation_context jsonb,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists kits_user_id_idx on public.kits (user_id);
create unique index if not exists kits_user_dedupe_idx
  on public.kits (user_id, dedupe_hash)
  where dedupe_hash is not null and status <> 'failed';

-- Keep updated_at current on every row change.
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists kits_set_updated_at on public.kits;
create trigger kits_set_updated_at
  before update on public.kits
  for each row execute function public.set_updated_at();

-- Row-level security: a signed-in user can only ever see or modify their own kits.
alter table public.kits enable row level security;

drop policy if exists "kits_select_own" on public.kits;
create policy "kits_select_own" on public.kits
  for select using (auth.uid() = user_id);

drop policy if exists "kits_insert_own" on public.kits;
create policy "kits_insert_own" on public.kits
  for insert with check (auth.uid() = user_id);

drop policy if exists "kits_update_own" on public.kits;
create policy "kits_update_own" on public.kits
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "kits_delete_own" on public.kits;
create policy "kits_delete_own" on public.kits
  for delete using (auth.uid() = user_id);
