import { AppShell } from "@/components/AppShell";

function Bar({ className = "" }: { className?: string }) {
  return <div className={`skeleton ${className}`} />;
}

function NavPlaceholder() {
  return <div className="w-8 h-8 rounded-full skeleton" />;
}

export function DashboardSkeleton() {
  return (
    <AppShell activeLabel="dashboard" navSlot={<NavPlaceholder />}>
      <div aria-busy="true" aria-label="Loading your kits">
        <Bar className="h-7 w-40 mb-2" />
        <Bar className="h-4 w-64 mb-6" />
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Bar key={i} className="h-16" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-surface border border-ink-200 rounded p-4 space-y-3">
              <div className="flex gap-3">
                <Bar className="w-9 h-9" />
                <div className="flex-1 space-y-2">
                  <Bar className="h-4 w-2/3" />
                  <Bar className="h-3 w-1/3" />
                </div>
              </div>
              <Bar className="h-2 w-full" />
              <Bar className="h-2 w-5/6" />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}

export function KitSkeleton() {
  return (
    <AppShell navSlot={<NavPlaceholder />}>
      <div aria-busy="true" aria-label="Loading kit">
        <Bar className="h-3 w-20 mb-3" />
        <Bar className="h-8 w-80 max-w-full mb-2" />
        <Bar className="h-4 w-48 mb-8" />
        <div className="flex gap-4 mb-6 border-b border-ink-200 pb-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Bar key={i} className="h-4 w-20" />
          ))}
        </div>
        <div className="bg-surface border border-ink-200 rounded p-5 space-y-3">
          <Bar className="h-3 w-24" />
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-3/4" />
          <Bar className="h-3 w-24 mt-6" />
          <Bar className="h-4 w-full" />
          <Bar className="h-4 w-2/3" />
        </div>
      </div>
    </AppShell>
  );
}

export function PracticeSkeleton() {
  return (
    <AppShell navSlot={<NavPlaceholder />}>
      <div className="max-w-xl" aria-busy="true" aria-label="Loading practice session">
        <Bar className="h-3 w-20 mb-3" />
        <Bar className="h-7 w-32 mb-2" />
        <Bar className="h-4 w-56 mb-5" />
        <Bar className="h-1.5 w-full mb-5" />
        <Bar className="h-[260px] w-full" />
      </div>
    </AppShell>
  );
}
