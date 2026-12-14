import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { buttonClass } from "@/components/ui/Button";
import { DashboardList, type DashboardKit } from "@/components/dashboard/DashboardList";
import { TrackerBoard } from "@/components/dashboard/TrackerBoard";
import { computeKitStats } from "@/lib/ui/kitStats";
import type { Kit } from "@/types/kit";
import { applicationFromRow } from "@/types/application";
import { TodayCard } from "@/components/practice/TodayCard";
import { loadPracticeDays, loadReviews } from "@/lib/practice/load";
import { buildTodayQueue, indexReviews, type QueueKit } from "@/lib/practice/queue";
import { loadDashboardKits } from "@/lib/application/load";
import { cn } from "@/lib/utils/cn";

type View = "board" | "list";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { view: viewParam } = await searchParams;
  const view: View = viewParam === "list" ? "list" : "board";

  const supabase = await createClient();
  const [{ rows: kits, trackerReady }, reviews, practiceDays] = await Promise.all([
    loadDashboardKits(supabase),
    loadReviews(supabase),
    loadPracticeDays(supabase),
  ]);

  // Today's counts, from data already loaded (no extra round trips).
  const queueKits: QueueKit[] = kits
    .filter((k) => k.status === "ready" && (k.kit_data as Kit | null)?.flashcards?.length)
    .map((k) => ({
      id: k.id as string,
      title: (k.title as string | null) ?? "",
      interview_date: (k.interview_date as string | null | undefined) ?? null,
      flashcards: (k.kit_data as Kit).flashcards,
    }));
  const now = new Date();
  const today = buildTodayQueue(queueKits, indexReviews(reviews), now, now.toISOString().slice(0, 10));

  // Summarise on the server so the (potentially large) kit_data never ships to the browser.
  const items: DashboardKit[] = kits.map((k) => {
    const kit = k.kit_data as Kit | null;
    return {
      id: k.id as string,
      title: k.title as string | null,
      status: k.status as DashboardKit["status"],
      progress_step: k.progress_step as string | null,
      input_days: k.input_days as number,
      created_at: k.created_at as string,
      company: kit?.source.company ?? hostOf(k.input_company_url as string | null),
      role: kit?.role.title ?? null,
      stats: kit ? computeKitStats(kit) : null,
      application: applicationFromRow(k),
      interview_date: (k.interview_date as string | null | undefined) ?? null,
    };
  });

  return (
    <AppShell activeLabel="dashboard" navSlot={<NavbarAvatarServer />}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Your applications</h1>
          <p className="text-sm text-ink-600 font-serif mt-1">
            Every job you&apos;re preparing for — its prep kit and where the application stands.
          </p>
        </div>
        {items.length > 0 && (
          <div className="flex items-center gap-3">
            <ViewSwitch view={view} />
            <Link href="/kits/new" className={buttonClass()}>
              + New kit
            </Link>
          </div>
        )}
      </div>

      {queueKits.length > 0 && (
        <TodayCard dueTotal={today.dueTotal} newTotal={today.newTotal} practiceDays={practiceDays} />
      )}

      {items.length === 0 ? (
        <EmptyState />
      ) : view === "board" ? (
        <TrackerBoard initialKits={items} now={now.toISOString()} configured={trackerReady} />
      ) : (
        <DashboardList initialKits={items} showStage={trackerReady} />
      )}
    </AppShell>
  );
}

function ViewSwitch({ view }: { view: View }) {
  const options: { id: View; label: string; href: string }[] = [
    { id: "board", label: "Board", href: "/dashboard" },
    { id: "list", label: "List", href: "/dashboard?view=list" },
  ];
  return (
    <nav aria-label="Dashboard view" className="flex gap-1 p-1 bg-ink-100 rounded text-sm font-sans">
      {options.map((o) => (
        <Link
          key={o.id}
          href={o.href}
          aria-current={view === o.id ? "page" : undefined}
          className={cn(
            "px-3 py-1 rounded-sm transition-colors",
            view === o.id ? "bg-surface text-ink-950 font-medium shadow-sm" : "text-ink-500 hover:text-ink-800"
          )}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

function hostOf(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

function EmptyState() {
  return (
    <div className="relative border border-dashed border-ink-300 rounded bg-surface overflow-hidden">
      <div className="absolute inset-0 bg-dots opacity-50" />
      <div className="relative px-6 py-16 text-center max-w-md mx-auto">
        <span className="inline-flex w-12 h-12 border-2 border-ink-950 rounded-sm items-center justify-center font-mono text-lg font-bold mb-5 bg-surface">
          /
        </span>
        <p className="font-sans text-lg font-semibold text-ink-950 mb-1">No kits yet</p>
        <p className="text-sm text-ink-600 font-serif mb-6 leading-relaxed">
          Paste a job description and a company URL — in a couple of minutes you&apos;ll have a company brief,
          questions, flashcards and a study plan.
        </p>
        <Link href="/kits/new" className={buttonClass("primary", "lg")}>
          Create your first kit →
        </Link>
      </div>
    </div>
  );
}
