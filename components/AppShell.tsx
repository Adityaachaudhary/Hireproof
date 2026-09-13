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
      <header className="h-12 border-b border-ink-200 bg-surface flex items-center justify-between px-4 md:px-6 shrink-0 sticky top-0 z-40">
        <a href="/dashboard" className="flex items-center gap-2">
          <span className="w-6 h-6 border-2 border-ink-950 rounded-sm flex items-center justify-center font-mono text-xs font-bold">
            /
          </span>
          <span className="font-sans font-semibold text-sm text-ink-950 hidden sm:inline">
            Interview Prep Kit
          </span>
        </a>
        {navSlot}
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-48 shrink-0 border-r border-ink-200 bg-surface hidden md:flex flex-col py-5 px-3">
          <nav className="flex flex-col gap-0.5">
            <p className="text-[10px] font-sans font-semibold text-ink-400 uppercase tracking-widest px-2 mb-2">
              Navigation
            </p>
            <a
              href="/dashboard"
              className={`flex items-center gap-2.5 text-sm font-sans px-2.5 py-2 rounded transition-colors ${
                activeLabel === "dashboard"
                  ? "bg-ink-950 text-paper font-medium"
                  : "text-ink-600 hover:bg-ink-100 hover:text-ink-950"
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                <rect x="1" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="1" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
                <rect x="8" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
              </svg>
              Your kits
            </a>
            <a
              href="/kits/new"
              className={`flex items-center gap-2.5 text-sm font-sans px-2.5 py-2 rounded transition-colors ${
                activeLabel === "new"
                  ? "bg-ink-950 text-paper font-medium"
                  : "text-ink-600 hover:bg-ink-100 hover:text-ink-950"
              }`}
            >
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none" className="shrink-0">
                <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2" />
                <path d="M7 4.5v5M4.5 7h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
              </svg>
              New kit
            </a>
          </nav>
        </aside>

        {/* Mobile bottom nav */}
        <div className="md:hidden fixed bottom-0 left-0 right-0 h-12 bg-surface border-t border-ink-200 flex items-center justify-around z-40">
          <a
            href="/dashboard"
            className={`flex flex-col items-center gap-0.5 text-xs font-sans px-4 py-1 ${
              activeLabel === "dashboard" ? "text-ink-950 font-medium" : "text-ink-500"
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
              <rect x="1" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
              <rect x="8" y="1" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
              <rect x="1" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
              <rect x="8" y="8" width="5" height="5" rx="0.5" stroke="currentColor" strokeWidth="1.2" />
            </svg>
            Kits
          </a>
          <a
            href="/kits/new"
            className={`flex flex-col items-center gap-0.5 text-xs font-sans px-4 py-1 ${
              activeLabel === "new" ? "text-ink-950 font-medium" : "text-ink-500"
            }`}
          >
            <svg width="16" height="16" viewBox="0 0 14 14" fill="none">
              <circle cx="7" cy="7" r="5.5" stroke="currentColor" strokeWidth="1.2" />
              <path d="M7 4.5v5M4.5 7h5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            New
          </a>
        </div>

        <main className="flex-1 min-w-0 px-4 md:px-8 py-6 md:py-8 pb-16 md:pb-8 max-w-5xl">
          {children}
        </main>
      </div>
    </div>
  );
}
