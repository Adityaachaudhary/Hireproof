import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { PracticeSession } from "@/components/builder/PracticeSession";
import { loadReviews } from "@/lib/practice/load";

export default async function PracticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: kit }, reviews] = await Promise.all([
    supabase.from("kits").select("id, kit_data, status").eq("id", id).maybeSingle(),
    loadReviews(supabase, id),
  ]);

  if (!kit || kit.status !== "ready" || !kit.kit_data) notFound();

  return (
    <AppShell navSlot={<NavbarAvatarServer />}>
      <PracticeSession kitId={id} initialKit={kit.kit_data} reviews={reviews} now={new Date().toISOString()} />
    </AppShell>
  );
}
