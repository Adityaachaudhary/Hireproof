import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { TodayView } from "@/components/practice/TodayView";
import { loadPracticeDays, loadQueueKits, loadReviews } from "@/lib/practice/load";

export const metadata = { title: "Today" };

export default async function TodayPage() {
  const supabase = await createClient();
  // Three queries, in parallel; the browser makes no further requests until it saves ratings.
  const [kits, reviews, practiceDays] = await Promise.all([
    loadQueueKits(supabase),
    loadReviews(supabase),
    loadPracticeDays(supabase),
  ]);

  return (
    <AppShell activeLabel="today" navSlot={<NavbarAvatarServer />}>
      <TodayView kits={kits} reviews={reviews} practiceDays={practiceDays} now={new Date().toISOString()} />
    </AppShell>
  );
}
