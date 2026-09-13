import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

/**
 * Uses the anon key + the request's session cookies, so every query this
 * client makes is subject to the kits table's RLS policies
 * (auth.uid() = user_id). This is the client every authenticated
 * request-scoped operation should use — never the service-role client
 * below, which bypasses RLS entirely.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              cookieStore.set(name, value, options);
            });
          } catch {
            // Called from a Server Component render — middleware refreshes
            // the session instead. Safe to ignore here.
          }
        },
      },
    }
  );
}
