import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit, type Kit } from "@/types/kit";
import { buildSchedule } from "@/lib/pipeline/schedule";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  let body: unknown;
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid JSON body." } }, { status: 400 });
  }

  const days = Number((body as { days?: unknown }).days);
  if (!Number.isInteger(days) || days < 1 || days > 90) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "days must be an integer between 1 and 90." } },
      { status: 400 }
    );
  }

  const { data: row } = await supabase
    .from("kits")
    .select("kit_data")
    .eq("id", id)
    .maybeSingle();

  if (!row?.kit_data) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Kit not found or not ready." } }, { status: 404 });
  }

  const kit = row.kit_data as Kit;
  const newSchedule = buildSchedule(kit.questions, kit.role.requirements, days);
  const updatedKit: Kit = { ...kit, schedule: newSchedule };

  const result = safeValidateKit(updatedKit);
  if (!result.ok) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Rescheduled kit failed validation.", issues: result.issues } },
      { status: 500 }
    );
  }

  const { error } = await supabase
    .from("kits")
    .update({ kit_data: result.kit, input_days: days })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ kit_data: result.kit, days });
}
