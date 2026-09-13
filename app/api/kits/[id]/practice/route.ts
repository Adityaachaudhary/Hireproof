import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit, type Kit } from "@/types/kit";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Invalid JSON body." } }, { status: 400 });
  }
  const { flashcard_id, confidence } = body as { flashcard_id?: string; confidence?: number };
  if (!flashcard_id || ![1, 2, 3, 4, 5].includes(Number(confidence))) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "flashcard_id and confidence (1-5) are required." } },
      { status: 400 }
    );
  }

  const { data: row, error: fetchError } = await supabase.from("kits").select("kit_data").eq("id", id).maybeSingle();
  if (fetchError) return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: fetchError.message } }, { status: 500 });
  if (!row?.kit_data) return NextResponse.json({ error: { code: "NOT_FOUND", message: "Kit not found." } }, { status: 404 });

  const kit = row.kit_data as Kit;
  const cardExists = kit.flashcards.some((f) => f.id === flashcard_id);
  if (!cardExists) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Flashcard not found in this kit." } }, { status: 404 });
  }

  const updatedKit: Kit = {
    ...kit,
    flashcards: kit.flashcards.map((f) =>
      f.id === flashcard_id
        ? { ...f, confidence: confidence as 1 | 2 | 3 | 4 | 5, last_reviewed_at: new Date().toISOString() }
        : f
    ),
  };

  const result = safeValidateKit(updatedKit);
  if (!result.ok) {
    return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "Update failed validation." } }, { status: 500 });
  }

  const { error: updateError } = await supabase.from("kits").update({ kit_data: result.kit }).eq("id", id);
  if (updateError) return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: updateError.message } }, { status: 500 });

  return NextResponse.json({ kit_data: result.kit });
}
