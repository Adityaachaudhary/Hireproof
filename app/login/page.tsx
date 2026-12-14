"use client";

import Link from "next/link";
import { Suspense, useState, useTransition } from "react";
import { useSearchParams } from "next/navigation";
import { signIn, signUp } from "@/app/actions/auth";
import { Button, Spinner } from "@/components/ui/Button";
import { Input, Label, FieldError } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import { LogoMark } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  LayoutGrid,
  ListChecks,
  Lock,
  Mail,
  Mic,
  ShieldCheck,
} from "lucide-react";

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
    <main className="min-h-screen grid lg:grid-cols-[1fr_1.1fr] bg-paper">
      {/* Left: brand panel (desktop only) */}
      <aside className="hidden lg:flex flex-col justify-between bg-surface border-r border-ink-200 p-12 relative overflow-hidden">
        <div className="absolute inset-0 bg-dots opacity-60" aria-hidden />
        <div className="absolute -right-24 -bottom-24 w-80 h-80 rounded-full border-[40px] border-accent/10" aria-hidden />
        <Link href="/" className="relative flex items-center gap-2.5">
          <LogoMark />
          <span className="font-sans font-semibold tracking-tight text-ink-950">Interview Prep Kit</span>
        </Link>
        <div className="relative max-w-md">
          <p className="text-xs font-sans font-semibold text-accent uppercase tracking-widest mb-4">Your prep workspace</p>
          <p className="font-sans text-3xl font-semibold leading-tight tracking-tight text-ink-950">
            Preparation is the difference between hoping it goes well and knowing it will.
          </p>
          <ul className="mt-10 space-y-4">
            {[
              { Icon: Building2, text: "A researched brief on the company" },
              { Icon: ListChecks, text: "Questions mapped to every requirement" },
              { Icon: Mic, text: "Mock interviews with instant feedback" },
              { Icon: LayoutGrid, text: "Every application tracked on one board" },
            ].map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-sans text-ink-700">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-accent-soft text-accent shrink-0">
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative flex items-center gap-2 text-xs font-sans text-ink-500">
          <ShieldCheck className="w-4 h-4 text-success" strokeWidth={2} aria-hidden />
          Your kits are private to your account.
        </p>
      </aside>

      {/* Right: form */}
      <div className="relative flex items-center justify-center px-4 py-16 sm:py-12">
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-7 text-center">
            <Link href="/" className="inline-flex items-center gap-2.5 mb-6 lg:hidden">
              <LogoMark />
              <span className="font-sans font-semibold tracking-tight text-ink-950">Interview Prep Kit</span>
            </Link>
            <h1 className="font-sans text-2xl sm:text-3xl font-semibold tracking-tight text-ink-950">
              {mode === "signIn" ? "Welcome back" : "Create your account"}
            </h1>
            <p className="text-sm text-ink-600 mt-2 font-serif">
              {mode === "signIn"
                ? "Pick up your prep kits where you left off."
                : "Start turning job postings into study plans."}
            </p>
          </div>

          {/* Mode switcher */}
          <div className="grid grid-cols-2 p-1 mb-4 bg-ink-100 rounded-md text-sm font-sans" role="tablist">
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
                className={`py-2 rounded transition-colors ${
                  mode === m ? "bg-surface text-ink-950 font-medium shadow-sm" : "text-ink-500 hover:text-ink-800"
                }`}
              >
                {m === "signIn" ? "Sign in" : "Sign up"}
              </button>
            ))}
          </div>

          <Panel className="p-6 sm:p-7 shadow-pop">
            <form action={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400 pointer-events-none" strokeWidth={1.8} aria-hidden />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    placeholder="you@example.com"
                    className="pl-9 py-2.5"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="password">Password</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-400 pointer-events-none" strokeWidth={1.8} aria-hidden />
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={mode === "signUp" ? 8 : undefined}
                    autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                    placeholder="••••••••"
                    className="pl-9 pr-11 py-2.5"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded text-ink-400 hover:text-ink-950 hover:bg-ink-100"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.8} aria-hidden />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.8} aria-hidden />
                    )}
                  </button>
                </div>
                {mode === "signUp" && <p className="mt-1.5 text-xs text-ink-500">At least 8 characters.</p>}
              </div>

              {notice && (
                <p role="status" className="flex items-start gap-2 text-sm font-sans text-accent-ink bg-accent-soft border border-accent/25 rounded px-3 py-2.5">
                  <Mail className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.8} aria-hidden />
                  {notice}
                </p>
              )}
              <FieldError>{error}</FieldError>

              <Button type="submit" size="lg" className="w-full" disabled={pending}>
                {pending && <Spinner />}
                {pending ? "Please wait…" : mode === "signIn" ? "Sign in" : "Create account"}
                {!pending && <ArrowRight className="w-4 h-4" aria-hidden />}
              </Button>
            </form>
          </Panel>

          <p className="text-center text-sm font-sans text-ink-500 mt-6">
            <Link href="/" className="inline-flex items-center gap-1.5 hover:text-ink-950">
              <ArrowLeft className="w-4 h-4" aria-hidden /> Back to home
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
