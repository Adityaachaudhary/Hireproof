"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export interface AuthResult {
  error?: string;
  /** Non-error message, e.g. "check your inbox to confirm your email". */
  notice?: string;
}

const CONFIRM_EMAIL_NOTICE =
  "Account created — check your inbox and click the confirmation link, then sign in here.";

export async function signUp(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Email and password are required." };
  if (password.length < 8) return { error: "Password must be at least 8 characters." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };

  // When the Supabase project requires email confirmation, signUp succeeds
  // but returns no session — the user can't sign in until they confirm.
  // Redirecting to /dashboard here would just bounce back to /login silently.
  if (!data.session) return { notice: CONFIRM_EMAIL_NOTICE };

  redirect("/dashboard");
}

export async function signIn(formData: FormData): Promise<AuthResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!email || !password) return { error: "Email and password are required." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Keep credential failures generic (don't reveal which part was wrong),
    // but surface the cases where the password was actually fine.
    const code = (error as { code?: string }).code ?? "";
    const msg = error.message.toLowerCase();
    if (code === "email_not_confirmed" || msg.includes("not confirmed")) {
      return { error: "Your email isn't confirmed yet — click the link we emailed you, then sign in again." };
    }
    if (code === "over_request_rate_limit" || error.status === 429) {
      return { error: "Too many attempts — please wait a minute and try again." };
    }
    return { error: "Invalid email or password." };
  }

  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
