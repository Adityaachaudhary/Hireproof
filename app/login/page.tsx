"use client";

import { useState, useTransition } from "react";
import { signIn, signUp } from "@/app/actions/auth";
import { Button } from "@/components/ui/Button";
import { Input, Label, FieldError } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";

export default function LoginPage() {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [error, setError] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(undefined);
    startTransition(async () => {
      const action = mode === "signIn" ? signIn : signUp;
      const result = await action(formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="inline-flex items-center gap-2 mb-3">
            <span className="w-6 h-6 border-2 border-ink-950 rounded-sm flex items-center justify-center font-mono text-xs font-bold">
              /
            </span>
            <span className="font-sans font-semibold tracking-tight text-ink-950">
              Interview Prep Kit
            </span>
          </div>
          <h1 className="font-sans text-xl font-semibold text-ink-950">
            {mode === "signIn" ? "Sign in" : "Create your account"}
          </h1>
          <p className="text-sm text-ink-600 mt-1 font-serif">
            {mode === "signIn"
              ? "Pick up your prep kits where you left off."
              : "Start turning job postings into study plans."}
          </p>
        </div>

        <Panel className="p-6">
          <form action={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={mode === "signUp" ? 8 : undefined}
                autoComplete={mode === "signIn" ? "current-password" : "new-password"}
                placeholder="••••••••"
              />
              {mode === "signUp" && (
                <p className="mt-1 text-xs text-ink-500">At least 8 characters.</p>
              )}
            </div>

            <FieldError>{error}</FieldError>

            <Button type="submit" className="w-full" disabled={pending}>
              {pending ? "Please wait…" : mode === "signIn" ? "Sign in" : "Create account"}
            </Button>
          </form>
        </Panel>

        <p className="text-center text-sm text-ink-600 mt-4">
          {mode === "signIn" ? "New here?" : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setError(undefined);
              setMode(mode === "signIn" ? "signUp" : "signIn");
            }}
            className="font-medium text-ink-950 underline underline-offset-2"
          >
            {mode === "signIn" ? "Create an account" : "Sign in"}
          </button>
        </p>
      </div>
    </main>
  );
}
