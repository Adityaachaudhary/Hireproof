import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { KitView } from "@/components/builder/KitView";

export default async function KitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: kit } = await supabase.from("kits").select("*").eq("id", id).maybeSingle();

  if (!kit) notFound();

  return (
    <AppShell navSlot={<NavbarAvatarServer />}>
      <KitView kitId={id} initial={kit} />
    </AppShell>
  );
}
