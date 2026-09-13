import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * SERVER-ONLY. Uses the service role key, which bypasses row-level
 * security entirely. Never import this into a Client Component or
 * expose SUPABASE_SERVICE_ROLE_KEY to the browser.
 *
 * Why this exists: kit generation runs as a detached background task
 * (see app/api/kits/route.ts) that continues after the triggering
 * request has already responded, so there is no user session/cookie
 * context available to scope an RLS-respecting client. We compensate by
 * always setting `user_id` explicitly and only ever writing to the one
 * row this job owns (`kits.id` captured at task start).
 */
export function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY (and NEXT_PUBLIC_SUPABASE_URL) must be set for background jobs");
  }
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
