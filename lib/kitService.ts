import type { SupabaseClient } from "@supabase/supabase-js";
import { computeDedupeHash } from "@/lib/utils/dedupeHash";
import { runKitGenerationJob } from "@/lib/kitGenerationJob";

export interface CreateKitInput {
  jd: string;
  companyUrl: string;
  days: number;
}

export interface CreateKitResult {
  id: string;
  status: string;
  deduped: boolean;
  validationError?: string;
}

function validate(input: CreateKitInput): string | undefined {
  if (!input.jd || input.jd.trim().length === 0) return "Job description is required.";
  if (!input.companyUrl || input.companyUrl.trim().length === 0) return "Company URL is required.";
  try {
    new URL(input.companyUrl);
  } catch {
    return "Company URL is not a valid URL.";
  }
  if (!Number.isInteger(input.days) || input.days < 1) return "Days must be a positive whole number.";
  return undefined;
}

/**
 * Creates a kit row (or returns the existing one if this exact jd+company
 * was already submitted by this user — Section 10's duplicate-submission
 * case) and fires the generation job in the background, unawaited. The
 * caller gets an immediate response; the frontend polls GET /api/kits/[id]
 * for progress.
 */
export async function createKit(
  supabase: SupabaseClient,
  userId: string,
  input: CreateKitInput
): Promise<CreateKitResult> {
  const validationError = validate(input);
  if (validationError) {
    return { id: "", status: "invalid", deduped: false, validationError };
  }

  const dedupeHash = computeDedupeHash(input.jd, input.companyUrl);

  const { data: existing } = await supabase
    .from("kits")
    .select("id, status")
    .eq("user_id", userId)
    .eq("dedupe_hash", dedupeHash)
    .maybeSingle();

  if (existing) {
    return { id: existing.id, status: existing.status, deduped: true };
  }

  const { data: inserted, error } = await supabase
    .from("kits")
    .insert({
      user_id: userId,
      status: "pending",
      input_jd: input.jd,
      input_company_url: input.companyUrl,
      input_days: input.days,
      dedupe_hash: dedupeHash,
    })
    .select("id, status")
    .single();

  if (error || !inserted) {
    throw new Error(error?.message ?? "Failed to create kit");
  }

  // Fire-and-forget: the job updates the row as it progresses. See
  // lib/kitGenerationJob.ts for why this relies on a persistent Node
  // process rather than classic serverless.
  void runKitGenerationJob({
    kitId: inserted.id,
    jd: input.jd,
    companyUrl: input.companyUrl,
    days: input.days,
  });

  return { id: inserted.id, status: inserted.status, deduped: false };
}
