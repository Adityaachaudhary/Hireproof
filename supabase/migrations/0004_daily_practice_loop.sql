-- 0004_daily_practice_loop.sql
-- Daily practice loop (docs/features/daily-practice-loop.md):
--   * kits.interview_date: the real interview date (optional)
--   * card_reviews: spaced-repetition (SM-2) state per flashcard
--   * practice_days: one row per user per day they practised (streaks)
-- Safe to re-run.

alter table public.kits add column if not exists interview_date date;

create table if not exists public.card_reviews (
  kit_id uuid not null references public.kits(id) on delete cascade,
  card_id text not null check (char_length(card_id) between 1 and 64),
  user_id uuid not null references auth.users(id) on delete cascade,
  ease real not null default 2.5 check (ease between 1.3 and 5),
  interval_days integer not null default 0 check (interval_days between 0 and 3650),
  reps integer not null default 0 check (reps >= 0),
  lapses integer not null default 0 check (lapses >= 0),
  last_rating smallint check (last_rating between 1 and 5),
  last_reviewed_at timestamptz,
  due_at timestamptz not null default now(),
  primary key (kit_id, card_id)
);

-- "What's due for this user" is the hot query.
create index if not exists card_reviews_user_due_idx on public.card_reviews (user_id, due_at);

alter table public.card_reviews enable row level security;

drop policy if exists "card_reviews_select_own" on public.card_reviews;
create policy "card_reviews_select_own" on public.card_reviews
  for select using (auth.uid() = user_id);

drop policy if exists "card_reviews_insert_own" on public.card_reviews;
create policy "card_reviews_insert_own" on public.card_reviews
  for insert with check (auth.uid() = user_id);

drop policy if exists "card_reviews_update_own" on public.card_reviews;
create policy "card_reviews_update_own" on public.card_reviews
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "card_reviews_delete_own" on public.card_reviews;
create policy "card_reviews_delete_own" on public.card_reviews
  for delete using (auth.uid() = user_id);

create table if not exists public.practice_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  reviews integer not null default 0 check (reviews >= 0),
  primary key (user_id, day)
);

alter table public.practice_days enable row level security;

drop policy if exists "practice_days_select_own" on public.practice_days;
create policy "practice_days_select_own" on public.practice_days
  for select using (auth.uid() = user_id);

drop policy if exists "practice_days_insert_own" on public.practice_days;
create policy "practice_days_insert_own" on public.practice_days
  for insert with check (auth.uid() = user_id);

drop policy if exists "practice_days_update_own" on public.practice_days;
create policy "practice_days_update_own" on public.practice_days
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
