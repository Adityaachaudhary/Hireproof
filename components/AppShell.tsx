import Link from "next/link";
import { Logo } from "@/components/Logo";

const GridIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className="shrink-0">
    <rect x="1" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
    <rect x="8" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
    <rect x="1" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
    <rect x="8" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
  </svg>
);

const PlusIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className="shrink-0">
    <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2" />
    <path d="M7 4.5v5M4.5 7h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const BookIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className="shrink-0">
    <path d="M2 2.5h3.5A1.5 1.5 0 0 1 7 4v8a1.2 1.2 0 0 0-1.2-1.2H2z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M12 2.5H8.5A1.5 1.5 0 0 0 7 4v8a1.2 1.2 0 0 1 1.2-1.2H12z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" />
  </svg>
);

const SunIcon = ({ size = 14 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 14 14" fill="none" className="shrink-0">
    <circle cx="7" cy="7" r="2.6" stroke="currentColor" strokeWidth="1.2" />
    <path d="M7 1v1.5M7 11.5V13M1 7h1.5M11.5 7H13M2.8 2.8l1 1M10.2 10.2l1 1M2.8 11.2l1-1M10.2 3.8l1-1" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const NAV = [
  { key: "today", href: "/today", label: "Today", mobileLabel: "Today", Icon: SunIcon },
  { key: "dashboard", href: "/dashboard", label: "Your kits", mobileLabel: "Kits", Icon: GridIcon },
  { key: "new", href: "/kits/new", label: "New kit", mobileLabel: "New", Icon: PlusIcon },
  { key: "stories", href: "/stories", label: "Story bank", mobileLabel: "Stories", Icon: BookIcon },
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
      <header className="h-12 border-b border-ink-200 bg-surface/90 backdrop-blur flex items-center justify-between px-4 md:px-6 shrink-0 sticky top-0 z-40">
        <Logo />
        {navSlot}
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-52 shrink-0 border-r border-ink-200 bg-surface hidden md:flex flex-col py-5 px-3">
          <nav className="flex flex-col gap-0.5">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest px-2 mb-2">
              Navigation
            </p>
            {NAV.map(({ key, href, label, Icon }) => (
              <Link
                key={key}
                href={href}
                className={`flex items-center gap-2.5 text-sm font-sans px-2.5 py-2 rounded transition-colors ${
                  activeLabel === key
                    ? "bg-ink-950 text-paper font-medium"
                    : "text-ink-600 hover:bg-ink-100 hover:text-ink-950"
                }`}
              >
                <Icon />
                {label}
              </Link>
            ))}
          </nav>

          <div className="mt-auto px-2 pt-6">
            <div className="border border-dashed border-ink-200 rounded p-3">
              <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest mb-1">Tip</p>
              <p className="text-xs font-serif text-ink-600 leading-relaxed">
                Ten minutes on Today&apos;s review each day beats cramming — cards come back right before you&apos;d forget them.
              </p>
            </div>
          </div>
        </aside>

        {/* Mobile bottom nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 h-12 bg-surface border-t border-ink-200 flex items-center justify-around z-40">
          {NAV.map(({ key, href, mobileLabel, Icon }) => (
            <Link
              key={key}
              href={href}
              className={`flex flex-col items-center gap-0.5 text-xs font-sans px-4 py-1 ${
                activeLabel === key ? "text-ink-950 font-medium" : "text-ink-500"
              }`}
            >
              <Icon size={16} />
              {mobileLabel}
            </Link>
          ))}
        </div>

        <main className="flex-1 min-w-0 px-4 md:px-8 py-6 md:py-8 pb-20 md:pb-10">
          <div className="max-w-5xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
