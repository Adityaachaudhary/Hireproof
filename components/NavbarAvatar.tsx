"use client";

import { useRef, useState, useEffect } from "react";
import { signOut } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/client";

export function NavbarAvatar({ email: emailProp }: { email?: string }) {
  const [email, setEmail] = useState(emailProp ?? "");
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // When no email is passed (client-only pages), fetch it from the browser client
  useEffect(() => {
    if (emailProp !== undefined) return;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data }) => {
      if (data.user?.email) setEmail(data.user.email);
    });
  }, [emailProp]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const initial = email.charAt(0).toUpperCase();

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-9 h-9 rounded-full bg-accent-soft text-accent-ink border border-accent/25 text-sm font-sans font-semibold flex items-center justify-center hover:bg-accent hover:text-accent-fg transition-colors"
        aria-label="Account menu"
        aria-expanded={open}
      >
        {initial || "?"}
      </button>

      {open && (
        <div className="absolute right-0 top-11 w-56 bg-surface border border-ink-200 rounded-lg shadow-pop z-50 overflow-hidden animate-fade-up">
          <div className="px-3 py-2.5 border-b border-ink-100">
            <p className="text-xs font-sans text-ink-500 truncate">{email || "Loading…"}</p>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              className="w-full text-left px-3 py-2.5 text-sm font-sans text-ink-700 hover:bg-danger-soft hover:text-danger transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
