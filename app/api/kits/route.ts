import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createKit } from "@/lib/kitService";

/**
 * Accepts either a single case or an array (Section 2: "prepare for more
 * than one role at once ... uploading a file of description-and-company
 * pairs"). Body shape: { cases: [{ jd, company_url, days }, ...] }.
 */
export async function POST(request: NextRequest) {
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

  const cases = Array.isArray((body as { cases?: unknown })?.cases)
    ? (body as { cases: unknown[] }).cases
    : [body];

  if (cases.length === 0) {
    return NextResponse.json({ error: { code: "VALIDATION_FAILED", message: "No cases provided." } }, { status: 400 });
  }
  if (cases.length > 20) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "Too many cases in one upload (max 20)." } },
      { status: 400 }
    );
  }

  const results = await Promise.all(
    cases.map(async (c) => {
      const record = c as { jd?: unknown; company_url?: unknown; days?: unknown };
      try {
        return await createKit(supabase, user.id, {
          jd: String(record.jd ?? ""),
          companyUrl: String(record.company_url ?? ""),
          days: Number(record.days),
        });
      } catch (err) {
        return {
          id: "",
          status: "error",
          deduped: false,
          validationError: err instanceof Error ? err.message : "Unknown error creating kit.",
        };
      }
    })
  );

  return NextResponse.json({ results }, { status: 201 });
}

export async function GET() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: { code: "UNAUTHORIZED", message: "Sign in required." } }, { status: 401 });
  }

  const { data, error } = await supabase
    .from("kits")
    .select("id, title, status, progress_step, error_message, input_days, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: error.message } }, { status: 500 });
  }

  return NextResponse.json({ kits: data });
}
