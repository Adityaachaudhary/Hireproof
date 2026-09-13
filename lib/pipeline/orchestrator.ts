import { extractRequirements } from "./extractRequirements";
import { crawlCompanySite } from "./crawler";
import { searchPublicDiscussion } from "./publicDiscussion";
import { generateCompanyBrief } from "./companyBrief";
import { generateQuestions } from "./generateQuestions";
import { checkCoverage } from "./coverage";
import { generateFlashcards } from "./generateFlashcards";
import { buildSchedule } from "./schedule";
import { createIdGenerator } from "./idGenerator";
import { validateKit } from "@/types/kit";
import type { Kit, Question } from "@/types/kit";
import { PipelineError, SkippedSource } from "./errors";

const MAX_COVERAGE_PASSES = 3; // 1 initial pass + up to 2 gap-filling attempts, then report honestly

export interface RunPipelineInput {
  jd: string;
  companyUrl: string;
  days: number;
  /** Called at each major step so the frontend can show live progress (Section 2/12). */
  onProgress?: (step: string) => void | Promise<void>;
}

export interface RunPipelineResult {
  kit: Kit;
  skipped: SkippedSource[];
  /** Cached research context — persisted alongside the kit so single-section
   *  regeneration later doesn't need to re-crawl the company site from scratch. */
  context: {
    companyName: string;
    roleMeta: import("./extractRequirements").RoleMeta;
    companyBrief: import("./companyBrief").CompanyBriefResult;
    discussion: import("./publicDiscussion").DiscussionSnippet[];
    hiringPagesText: string;
    pages: { url: string; title: string; text: string }[];
  };
}

function deriveCompanyName(companyUrl: string, homepageTitle: string | undefined): string {
  if (homepageTitle) {
    // Titles are often "Careers at Acme" or "Acme - Home" — take the first
    // segment as a rough heuristic, falling back to the title itself.
    const firstSegment = homepageTitle.split(/[-|–]/)[0];
    const cleaned = firstSegment ? firstSegment.trim() : "";
    if (cleaned && cleaned.length < 60) return cleaned;
  }
  try {
    const host = new URL(companyUrl).hostname.replace(/^www\./, "");
    return host.split(".")[0] || host;
  } catch {
    return "the company";
  }
}

/**
 * Runs the full research + generation + validation pipeline. This is the
 * ONE implementation shared by the app's API route and the batch CLI
 * (Section 9 requires the CLI use "the same code your application uses,
 * not a parallel implementation").
 *
 * Sequencing matches the brief's Section 3: pasted text needs no
 * retrieval, the homepage needs crawling before it's useful, and a
 * discovered hiring process changes what questions get generated —
 * so research always completes before any question-generation call fires.
 */
export async function runPipeline(input: RunPipelineInput): Promise<RunPipelineResult> {
  const { jd, companyUrl, days, onProgress } = input;
  const skipped: SkippedSource[] = [];
  const idGen = createIdGenerator();
  const report = async (step: string) => {
    await onProgress?.(step);
  };

  if (!jd || jd.trim().length === 0) {
    throw new PipelineError("VALIDATION_FAILED", "Job description is required");
  }
  if (!Number.isInteger(days) || days < 1) {
    throw new PipelineError("VALIDATION_FAILED", "days must be a positive integer");
  }
  // Clamp absurd day counts (Section 10: "the user asks for a ... 60-day one")
  // rather than rejecting — schedule allocation handles large day counts
  // gracefully by leaving light-review days, so we just cap at a sane ceiling.
  const clampedDays = Math.min(days, 90);

  // --- Step 1: extract requirements from pasted text (no retrieval needed) ---
  await report("Extracting requirements from the job description");
  const { requirements, roleMeta } = await extractRequirements(jd);

  // --- Step 2: crawl the company site (needs retrieval before it's useful) ---
  await report("Crawling the company site for hiring info");
  const crawl = await crawlCompanySite(companyUrl).catch((err) => {
    skipped.push({ url: companyUrl, reason: err instanceof Error ? err.message : String(err) });
    return { pages: [], skipped: [] as SkippedSource[] };
  });
  skipped.push(...crawl.skipped);

  const companyName = deriveCompanyName(companyUrl, crawl.pages[0]?.title);

  // --- Step 3: public discussion of the interview process ---
  await report("Searching for public discussion of the interview process");
  const discussion = await searchPublicDiscussion(companyName, skipped);

  // --- Step 4: company brief, grounded only in what was actually retrieved ---
  await report("Writing the company brief");
  const companyBrief = await generateCompanyBrief(companyName, crawl.pages);

  const hiringPagesText = crawl.pages.map((p) => p.text).join(" ").slice(0, 8000);

  // --- Step 5: first-draft question generation (per requirement kind) ---
  await report("Generating interview questions");
  let questions: Question[] = await generateQuestions({
    requirements,
    roleMeta,
    companyBrief,
    discussion,
    hiringPagesText,
    generationBatch: 1,
    idGen,
  });

  // --- Step 6: coverage check + gap-filling loop (pure code, not the model) ---
  let passes = 1;
  let coverageResult = checkCoverage(requirements, questions);

  while (coverageResult.uncoveredMustIds.length > 0 && passes < MAX_COVERAGE_PASSES) {
    passes += 1;
    await report(`Closing coverage gaps (pass ${passes})`);
    const gapRequirements = requirements.filter((r) => coverageResult.uncoveredMustIds.includes(r.id));

    const gapQuestions = await generateQuestions({
      requirements: gapRequirements,
      roleMeta,
      companyBrief,
      discussion,
      hiringPagesText,
      generationBatch: passes,
      idGen,
    });

    questions = [...questions, ...gapQuestions];
    coverageResult = checkCoverage(requirements, questions);
  }

  // --- Step 7: flashcards, derived from the final validated question set ---
  await report("Building flashcards");
  const flashcards = generateFlashcards(questions, requirements, passes, idGen);

  // --- Step 8: schedule allocation (pure arithmetic, not the model) ---
  await report("Allocating the study schedule");
  const schedule = buildSchedule(questions, requirements, clampedDays);

  const kitCandidate = {
    source: {
      company: companyName,
      company_url: companyUrl,
      role: roleMeta.title,
      location: roleMeta.location,
      jd_chars: jd.length,
      researched_at: new Date().toISOString(),
      pages_used: crawl.pages.map((p) => p.url),
    },
    company_brief: {
      summary: companyBrief.summary,
      what_they_do: companyBrief.what_they_do,
      sources: companyBrief.sources,
    },
    role: {
      title: roleMeta.title,
      seniority: roleMeta.seniority,
      responsibilities: roleMeta.responsibilities,
      requirements,
    },
    questions,
    flashcards,
    schedule,
    coverage: {
      uncovered_requirement_ids: coverageResult.uncoveredIds,
      passes,
    },
  };

  let kit: Kit;
  try {
    await report("Validating the finished kit");
    kit = validateKit(kitCandidate);
  } catch (err) {
    throw new PipelineError(
      "VALIDATION_FAILED",
      `Generated kit failed structure validation: ${err instanceof Error ? err.message : String(err)}`,
      err
    );
  }

  return {
    kit,
    skipped,
    context: {
      companyName,
      roleMeta,
      companyBrief,
      discussion,
      hiringPagesText,
      pages: crawl.pages.map((p) => ({ url: p.url, title: p.title, text: p.text.slice(0, 3000) })),
    },
  };
}
