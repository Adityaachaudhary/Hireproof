"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button, buttonClass } from "@/components/ui/Button";
import { LogoMark } from "@/components/Logo";

export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-paper">
      <div className="text-center max-w-md animate-fade-up">
        <div className="inline-flex items-center gap-2 mb-10">
          <LogoMark />
          <span className="font-sans font-semibold tracking-tight text-ink-950">Interview Prep Kit</span>
        </div>
        <p className="font-mono text-4xl text-ink-950 mb-4" aria-hidden>
          ✕
        </p>
        <h1 className="font-sans text-xl font-semibold text-ink-950 mb-2">Something went wrong</h1>
        <p className="text-sm text-ink-600 font-serif mb-2">
          An unexpected error stopped this page from loading. Your kits are safe — try again in a moment.
        </p>
        {error.digest && <p className="text-xs font-mono text-ink-400 mb-8">ref: {error.digest}</p>}
        <div className="flex justify-center gap-2 mt-6">
          <Button onClick={() => reset()}>Try again</Button>
          <Link href="/dashboard" className={buttonClass("secondary")}>
            Go to your kits
          </Link>
        </div>
      </div>
    </main>
  );
}
