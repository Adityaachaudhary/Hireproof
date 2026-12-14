-- 0005_mock_interviews.sql
-- Mock interview with AI feedback (docs/features/mock-interview.md).
-- One row per answered question (and per answered follow-up). Safe to re-run.

create table if not exists public.mock_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kit_id uuid not null references public.kits(id) on delete cascade,
  question_id text not null check (char_length(question_id) between 1 and 64),
  -- Set when this attempt answers the AI's follow-up to another attempt.
  parent_attempt_id uuid references public.mock_attempts(id) on delete cascade,
  prompt text not null check (char_length(prompt) between 1 and 2000),
  answer text not null check (char_length(answer) between 1 and 12000),
  answer_hash text not null check (char_length(answer_hash) = 64),
  mode text not null default 'text' check (mode in ('text', 'voice')),
  duration_sec integer check (duration_sec between 0 and 7200),
  score smallint not null check (score between 0 and 10),
  feedback jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists mock_attempts_kit_idx on public.mock_attempts (kit_id, question_id, created_at desc);
-- Daily cap check: "how many did this user make in the last 24h".
create index if not exists mock_attempts_user_created_idx on public.mock_attempts (user_id, created_at desc);
-- Identical resubmissions reuse the stored feedback instead of calling the AI again.
create index if not exists mock_attempts_hash_idx on public.mock_attempts (user_id, answer_hash);

alter table public.mock_attempts enable row level security;

drop policy if exists "mock_attempts_select_own" on public.mock_attempts;
create policy "mock_attempts_select_own" on public.mock_attempts
  for select using (auth.uid() = user_id);

drop policy if exists "mock_attempts_insert_own" on public.mock_attempts;
create policy "mock_attempts_insert_own" on public.mock_attempts
  for insert with check (auth.uid() = user_id);

drop policy if exists "mock_attempts_delete_own" on public.mock_attempts;
create policy "mock_attempts_delete_own" on public.mock_attempts
  for delete using (auth.uid() = user_id);
