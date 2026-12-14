import Link from "next/link";
import { BookOpen, CalendarCheck, LayoutGrid, Lightbulb, Plus } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { cn } from "@/lib/utils/cn";

const NAV = [
  { key: "today", href: "/today", label: "Today", mobileLabel: "Today", Icon: CalendarCheck },
  { key: "dashboard", href: "/dashboard", label: "Applications", mobileLabel: "Jobs", Icon: LayoutGrid },
  { key: "new", href: "/kits/new", label: "New kit", mobileLabel: "New", Icon: Plus },
  { key: "stories", href: "/stories", label: "Story bank", mobileLabel: "Stories", Icon: BookOpen },
] as const;

export function AppShell({
  children,
  activeLabel,
  navSlot,
}: {
  children: React.ReactNode;
  activeLabel?: string;
  navSlot?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-paper">
      {/* Top navbar */}
      <header className="h-14 border-b border-ink-200 bg-surface/85 backdrop-blur-md flex items-center justify-between px-4 md:px-6 shrink-0 sticky top-0 z-40">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {navSlot}
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-56 shrink-0 border-r border-ink-200 bg-surface hidden md:flex flex-col py-5 px-3 sticky top-14 h-[calc(100vh-3.5rem)]">
          <nav className="flex flex-col gap-1" aria-label="Main">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest px-2.5 mb-2">
              Workspace
            </p>
            {NAV.map(({ key, href, label, Icon }) => {
              const active = activeLabel === key;
              return (
                <Link
                  key={key}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-2.5 text-sm font-sans px-2.5 py-2 rounded-md transition-colors",
                    active
                      ? "bg-accent-soft text-accent-ink font-medium"
                      : "text-ink-600 hover:bg-ink-100 hover:text-ink-950"
                  )}
                >
                  <Icon
                    className={cn("w-4 h-4 shrink-0", active ? "text-accent" : "text-ink-400 group-hover:text-ink-700")}
                    strokeWidth={1.8}
                    aria-hidden
                  />
                  {label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto pt-6">
            <div className="rounded-lg bg-ink-100 p-3.5">
              <p className="flex items-center gap-1.5 text-[10px] font-sans font-semibold text-ink-500 uppercase tracking-widest mb-1.5">
                <Lightbulb className="w-3.5 h-3.5 text-warning" strokeWidth={2} aria-hidden /> Tip
              </p>
              <p className="text-xs font-serif text-ink-600 leading-relaxed">
                Ten minutes on Today&apos;s review each day beats cramming — cards come back right before you&apos;d forget them.
              </p>
            </div>
          </div>
        </aside>

        {/* Mobile bottom nav */}
        <nav
          aria-label="Main"
          className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-surface/95 backdrop-blur-md border-t border-ink-200 grid grid-cols-4 z-40 pb-[env(safe-area-inset-bottom)]"
        >
          {NAV.map(({ key, href, mobileLabel, Icon }) => {
            const active = activeLabel === key;
            return (
              <Link
                key={key}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 text-[11px] font-sans",
                  active ? "text-accent font-medium" : "text-ink-500"
                )}
              >
                <span className={cn("flex items-center justify-center w-10 h-7 rounded-full transition-colors", active && "bg-accent-soft")}>
                  <Icon className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden />
                </span>
                {mobileLabel}
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 min-w-0 px-4 md:px-8 py-6 md:py-8 pb-24 md:pb-10">
          <div className="max-w-6xl mx-auto">{children}</div>
        </main>
      </div>
    </div>
  );
}
