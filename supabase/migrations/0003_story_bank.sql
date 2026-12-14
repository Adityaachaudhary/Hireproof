-- 0003_story_bank.sql
-- Story bank (docs/features/story-bank.md): a user's reusable STAR stories,
-- shared by all of their kits. Safe to re-run.

create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  situation text not null default '' check (char_length(situation) <= 2000),
  task text not null default '' check (char_length(task) <= 2000),
  action text not null default '' check (char_length(action) <= 2000),
  result text not null default '' check (char_length(result) <= 2000),
  competencies text[] not null default '{}' check (cardinality(competencies) <= 12),
  source text not null default 'manual' check (source in ('manual', 'resume_draft')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists stories_user_id_idx on public.stories (user_id, updated_at desc);

alter table public.stories enable row level security;

drop policy if exists "stories_select_own" on public.stories;
create policy "stories_select_own" on public.stories
  for select using (auth.uid() = user_id);

drop policy if exists "stories_insert_own" on public.stories;
create policy "stories_insert_own" on public.stories
  for insert with check (auth.uid() = user_id);

drop policy if exists "stories_update_own" on public.stories;
create policy "stories_update_own" on public.stories
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "stories_delete_own" on public.stories;
create policy "stories_delete_own" on public.stories
  for delete using (auth.uid() = user_id);
