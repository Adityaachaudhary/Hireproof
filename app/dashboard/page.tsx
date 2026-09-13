import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { StatusPill } from "@/components/StatusPill";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: kits } = await supabase
    .from("kits")
    .select("id, title, status, progress_step, error_message, input_days, created_at")
    .order("created_at", { ascending: false });

  return (
    <AppShell activeLabel="dashboard" navSlot={<NavbarAvatarServer />}>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-sans text-2xl font-semibold text-ink-950">Your kits</h1>
          <p className="text-sm text-ink-600 font-serif mt-1">
            Every prep kit you've started, in one place.
          </p>
        </div>
        <a href="/kits/new">
          <Button>New kit</Button>
        </a>
      </div>

      {(!kits || kits.length === 0) && (
        <Panel className="p-10 text-center">
          <p className="font-sans font-medium text-ink-950 mb-1">No kits yet</p>
          <p className="text-sm text-ink-600 font-serif mb-4">
            Paste a job description and a company URL to generate your first one.
          </p>
          <a href="/kits/new">
            <Button>Create your first kit</Button>
          </a>
        </Panel>
      )}

      {kits && kits.length > 0 && (
        <div className="border border-ink-200 rounded overflow-hidden bg-surface divide-y divide-ink-100">
          {kits.map((kit) => (
            <a
              key={kit.id}
              href={`/kits/${kit.id}`}
              className="flex items-center justify-between gap-4 px-4 py-4 hover:bg-ink-100/50 transition-colors"
            >
              <div className="min-w-0">
                <p className="font-sans text-sm font-medium text-ink-950 truncate">
                  {kit.title ?? "Untitled kit"}
                </p>
                <p className="text-xs text-ink-400 font-mono mt-0.5">
                  {kit.input_days} day{kit.input_days === 1 ? "" : "s"} ·{" "}
                  {new Date(kit.created_at).toLocaleDateString()}
                  {kit.progress_step ? ` · ${kit.progress_step}` : ""}
                </p>
              </div>
              <StatusPill status={kit.status} />
            </a>
          ))}
        </div>
      )}
    </AppShell>
  );
}
