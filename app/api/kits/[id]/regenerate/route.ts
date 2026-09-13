import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeValidateKit, type Kit } from "@/types/kit";
import {
  regenerateCompanyBrief,
  regenerateQuestionCategory,
  regenerateSchedule,
  regenerateFlashcards,
} from "@/lib/pipeline/regenerate";
import { checkCoverage } from "@/lib/pipeline/coverage";

const QUESTION_CATEGORIES = ["technical", "behavioural", "system-design", "company-fit"] as const;
type Section = "company_brief" | "schedule" | (typeof QUESTION_CATEGORIES)[number];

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
  const section = (body as { section?: string }).section as Section | undefined;
  if (!section || !["company_brief", "schedule", ...QUESTION_CATEGORIES].includes(section)) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "section must be one of: company_brief, schedule, technical, behavioural, system-design, company-fit" } },
      { status: 400 }
    );
  }

  const { data: row, error: fetchError } = await supabase
    .from("kits")
    .select("kit_data, generation_context, input_days")
    .eq("id", id)
    .maybeSingle();

  if (fetchError) {
    return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: fetchError.message } }, { status: 500 });
  }
  if (!row?.kit_data) {
    return NextResponse.json({ error: { code: "NOT_FOUND", message: "Kit not found or not ready yet." } }, { status: 404 });
  }

  const kit = row.kit_data as Kit;
  const context = row.generation_context as {
    companyName: string;
    roleMeta: { title: string; seniority: string; responsibilities: string[]; location: string };
    discussion: { title: string; url: string; snippet: string }[];
    hiringPagesText: string;
    pages: { url: string; title: string; text: string }[];
  } | null;

  if (!context) {
    return NextResponse.json(
      { error: { code: "VALIDATION_FAILED", message: "No cached research context available for regeneration on this kit." } },
      { status: 400 }
    );
  }

  try {
    let updatedKit: Kit = kit;

    if (section === "company_brief") {
      const pages = context.pages.map((p) => ({ url: p.url, title: p.title, text: p.text, links: [] }));
      const newBrief = await regenerateCompanyBrief(context.companyName, pages);
      updatedKit = { ...kit, company_brief: newBrief };
    } else if (section === "schedule") {
      const newSchedule = regenerateSchedule(kit.questions, kit.role.requirements, row.input_days);
      updatedKit = { ...kit, schedule: newSchedule };
    } else {
      // Question category regeneration
      const nextBatch = kit.coverage.passes + 1;
      const updatedQuestions = await regenerateQuestionCategory({
        category: section,
        currentQuestions: kit.questions,
        requirements: kit.role.requirements,
        roleMeta: context.roleMeta,
        companyBrief: kit.company_brief,
        discussion: context.discussion,
        hiringPagesText: context.hiringPagesText,
        nextGenerationBatch: nextBatch,
      });

      const updatedFlashcards = regenerateFlashcards(kit.flashcards, updatedQuestions, kit.role.requirements, nextBatch);
      const coverageResult = checkCoverage(kit.role.requirements, updatedQuestions);
      const newSchedule = regenerateSchedule(updatedQuestions, kit.role.requirements, row.input_days);

      updatedKit = {
        ...kit,
        questions: updatedQuestions,
        flashcards: updatedFlashcards,
        schedule: newSchedule,
        coverage: { uncovered_requirement_ids: coverageResult.uncoveredIds, passes: nextBatch },
      };
    }

    const result = safeValidateKit(updatedKit);
    if (!result.ok) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Regenerated kit failed structure validation.", issues: result.issues } },
        { status: 500 }
      );
    }

    const { error: updateError } = await supabase.from("kits").update({ kit_data: result.kit }).eq("id", id);
    if (updateError) {
      return NextResponse.json({ error: { code: "UNKNOWN_ERROR", message: updateError.message } }, { status: 500 });
    }

    return NextResponse.json({ kit_data: result.kit });
  } catch (err) {
    return NextResponse.json(
      { error: { code: "UNKNOWN_ERROR", message: err instanceof Error ? err.message : "Regeneration failed." } },
      { status: 500 }
    );
  }
}
