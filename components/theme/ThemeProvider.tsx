"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";

/**
 * Light / dark theme. next-themes puts the `dark` class on <html> before
 * first paint (no flash), follows the OS setting until the user picks one,
 * and remembers the choice in localStorage.
 */
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return (
    <NextThemesProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      {children}
    </NextThemesProvider>
  );
}
