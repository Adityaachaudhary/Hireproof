import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "@/components/AppShell";
import { NavbarAvatarServer } from "@/components/NavbarAvatarServer";
import { MockInterview } from "@/components/mock/MockInterview";
import { safeValidateKit } from "@/types/kit";
import { DAILY_FEEDBACK_LIMIT, type MockAttempt } from "@/types/mock";

export const metadata = { title: "Mock interview" };

export default async function MockPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { id } = await params;
  const { q } = await searchParams;
  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  // Page load: three queries, no AI calls.
  const [{ data: row }, attemptsRes, usedRes] = await Promise.all([
    supabase.from("kits").select("kit_data, status").eq("id", id).maybeSingle(),
    supabase
      .from("mock_attempts")
      .select("id, question_id, parent_attempt_id, prompt, answer, mode, duration_sec, score, feedback, created_at")
      .eq("kit_id", id)
      .order("created_at", { ascending: false })
      .limit(300),
    supabase.from("mock_attempts").select("id", { count: "exact", head: true }).gte("created_at", since),
  ]);

  if (!row || row.status !== "ready") notFound();
  const v = safeValidateKit(row.kit_data);
  if (!v.ok) notFound();

  // Before migration 0005 the table doesn't exist: show the page with no history.
  const attempts = (attemptsRes.error ? [] : attemptsRes.data ?? []) as MockAttempt[];
  const remaining = usedRes.error ? null : Math.max(0, DAILY_FEEDBACK_LIMIT - (usedRes.count ?? 0));

  return (
    <AppShell navSlot={<NavbarAvatarServer />}>
      <MockInterview
        kitId={id}
        kit={v.kit}
        initialAttempts={attempts}
        remainingToday={remaining}
        initialQuestionId={typeof q === "string" ? q : null}
      />
    </AppShell>
  );
}
