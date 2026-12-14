-- 0006_set_updated_at_search_path.sql
-- Supabase security advisor 0011 (function_search_path_mutable): pin the
-- trigger function's search_path so it cannot be hijacked by objects in
-- another schema. Behaviour is unchanged. Safe to re-run.

alter function public.set_updated_at() set search_path = '';
