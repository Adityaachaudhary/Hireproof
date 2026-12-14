import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { buttonClass } from "@/components/ui/Button";
import { DashboardList, type DashboardKit } from "@/components/dashboard/DashboardList";
import { computeKitStats } from "@/lib/ui/kitStats";
import type { Kit } from "@/types/kit";
import { TodayCard } from "@/components/practice/TodayCard";
import { loadPracticeDays, loadReviews } from "@/lib/practice/load";
import { buildTodayQueue, indexReviews, type QueueKit } from "@/lib/practice/queue";

export default async function DashboardPage() {
  const supabase = await createClient();
  const [{ data: kits }, reviews, practiceDays] = await Promise.all([
    supabase
      .from("kits")
      .select("id, title, status, progress_step, error_message, input_days, created_at, input_company_url, kit_data")
      .order("created_at", { ascending: false }),
    loadReviews(supabase),
    loadPracticeDays(supabase),
  ]);

  // Today's counts, from data already loaded (no extra round trips).
  const queueKits: QueueKit[] = (kits ?? [])
    .filter((k) => k.status === "ready" && (k.kit_data as Kit | null)?.flashcards?.length)
    .map((k) => ({ id: k.id, title: k.title ?? "", interview_date: null, flashcards: (k.kit_data as Kit).flashcards }));
  const now = new Date();
  const today = buildTodayQueue(queueKits, indexReviews(reviews), now, now.toISOString().slice(0, 10));

  // Summarise on the server so the (potentially large) kit_data never ships to the browser.
  const items: DashboardKit[] = (kits ?? []).map((k) => {
    const kit = k.kit_data as Kit | null;
    return {
      id: k.id,
      title: k.title,
      status: k.status,
      progress_step: k.progress_step,
      input_days: k.input_days,
      created_at: k.created_at,
      company: kit?.source.company ?? hostOf(k.input_company_url),
      role: kit?.role.title ?? null,
      stats: kit ? computeKitStats(kit) : null,
    };
  });

  return (
    <AppShell activeLabel="dashboard" navSlot={<NavbarAvatarServer />}>
      <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div>
          <h1 className="font-sans text-2xl font-semibold tracking-tight text-ink-950">Your kits</h1>
          <p className="text-sm text-ink-600 font-serif mt-1">Every prep kit you&apos;ve started, in one place.</p>
        </div>
        {items.length > 0 && (
          <Link href="/kits/new" className={buttonClass()}>
            + New kit
          </Link>
        )}
      </div>

      {queueKits.length > 0 && (
        <TodayCard dueTotal={today.dueTotal} newTotal={today.newTotal} practiceDays={practiceDays} />
      )}

      {items.length === 0 ? <EmptyState /> : <DashboardList initialKits={items} />}
    </AppShell>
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
