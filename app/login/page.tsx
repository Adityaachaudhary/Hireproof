"use client";

import Link from "next/link";
import { Suspense, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { signIn, signUp } from "@/app/actions/auth";
import { Button, Spinner } from "@/components/ui/Button";
import { Input, Label, FieldError } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import { LogoMark } from "@/components/Logo";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const searchParams = useSearchParams();
  const [mode, setMode] = useState<"signIn" | "signUp">(
    searchParams.get("mode") === "signup" ? "signUp" : "signIn"
  );
  const [error, setError] = useState<string | undefined>();
  const [notice, setNotice] = useState<string | undefined>();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(undefined);
    setNotice(undefined);
    startTransition(async () => {
      const action = mode === "signIn" ? signIn : signUp;
      const result = await action(formData);
      if (result?.error) setError(result.error);
      if (result?.notice) {
        setNotice(result.notice);
        setMode("signIn");
      }
    });
  }

  return (
    <main className="min-h-screen grid lg:grid-cols-2 bg-paper">
      {/* Left: brand panel (desktop only) */}
      <aside className="hidden lg:flex flex-col justify-between bg-ink-950 text-paper p-12 relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-[0.08]"
          style={{
            backgroundImage: "radial-gradient(#fff 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />
        <Link href="/" className="relative flex items-center gap-2">
          <span className="w-6 h-6 border-2 border-paper rounded-sm flex items-center justify-center font-mono text-xs font-bold">
            /
          </span>
          <span className="font-sans font-semibold tracking-tight">Interview Prep Kit</span>
        </Link>
        <div className="relative">
          <p className="font-serif text-3xl leading-snug max-w-md">
            &ldquo;Preparation is the difference between hoping it goes well and knowing it will.&rdquo;
          </p>
          <ul className="mt-10 space-y-3 text-sm font-sans text-ink-300">
            <li className="flex gap-3"><span className="font-mono text-paper">01</span> Researched company brief</li>
            <li className="flex gap-3"><span className="font-mono text-paper">02</span> Questions mapped to every requirement</li>
            <li className="flex gap-3"><span className="font-mono text-paper">03</span> Flashcards + a day-by-day plan</li>
          </ul>
        </div>
        <p className="relative text-xs font-mono text-ink-400">Your kits are private to your account.</p>
      </aside>

      {/* Right: form */}
      <div className="flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-6 text-center">
            <Link href="/" className="inline-flex items-center gap-2 mb-5 lg:hidden">
              <LogoMark />
              <span className="font-sans font-semibold tracking-tight text-ink-950">Interview Prep Kit</span>
            </Link>
            <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">
              {mode === "signIn" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="text-sm text-ink-600 mt-1 font-serif">
              {mode === "signIn"
                ? "Pick up your prep kits where you left off."
                : "Start turning job postings into study plans."}
            </p>
          </div>

          {/* Mode switcher */}
          <div className="grid grid-cols-2 p-1 mb-4 bg-ink-100 rounded text-sm font-sans" role="tablist">
            {(["signIn", "signUp"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => {
                  setError(undefined);
                  setNotice(undefined);
                  setMode(m);
                }}
                className={`py-1.5 rounded-sm transition-colors ${
                  mode === m ? "bg-surface text-ink-950 font-medium shadow-sm" : "text-ink-500 hover:text-ink-800"
                }`}
              >
                {m === "signIn" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <Panel className="p-6">
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "signUp" ? 8 : undefined}
                    autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                    placeholder="••••••••"
                    className="pr-16"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-sans text-ink-500 hover:text-ink-950 px-1.5 py-0.5"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                {mode === "signUp" && <p className="mt-1 text-xs text-ink-500">At least 8 characters.</p>}
              </div>

              {notice && (
                <p role="status" className="text-sm font-sans text-ink-950 bg-ink-100 border-l-2 border-ink-950 px-3 py-2">
                  ✉ {notice}
                </p>
              )}
              <FieldError>{error}</FieldError>

              <Button type="submit" className="w-full" disabled={pending}>
                {pending && <Spinner />}
                {pending ? "Please wait…" : mode === "signIn" ? "Sign in" : "Create account"}
              </Button>
            </form>
          </Panel>

          <p className="text-center text-xs font-mono text-ink-500 mt-6">
            <Link href="/" className="hover:text-ink-950 underline underline-offset-2">
              ← Back to home
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
