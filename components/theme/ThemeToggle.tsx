"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";
import { cn } from "@/lib/utils/cn";

/**
 * Navbar light/dark switch. Which icon shows is decided by CSS (the `dark`
 * class next-themes sets before paint), so the button never renders the
 * wrong icon during hydration.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle dark mode"
      title="Toggle dark mode"
      className={cn(
        "relative inline-flex items-center justify-center w-9 h-9 rounded-md border border-ink-200 bg-surface text-ink-600 hover:text-ink-950 hover:border-ink-300 hover:bg-ink-100 transition-colors",
        className
      )}
    >
      <Sun className="w-4 h-4 block dark:hidden" strokeWidth={1.8} aria-hidden />
      <Moon className="w-4 h-4 hidden dark:block" strokeWidth={1.8} aria-hidden />
    </button>
  );
}
