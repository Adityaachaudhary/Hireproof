import { createServiceClient } from "@/lib/supabase/serviceClient";
import { runPipeline } from "@/lib/pipeline/orchestrator";
import { PipelineError } from "@/lib/pipeline/errors";

/**
 * Runs the full pipeline for a kit that's already been inserted as
 * `status: 'pending'`, updating its row as it goes so the frontend's
 * polling GET can show live progress. This function is invoked
 * detached from the triggering request (see app/api/kits/route.ts) —
 * that's why it uses the service-role client rather than a
 * session-scoped one; there is no request/cookie context by the time
 * most of this runs.
 *
 * Deployment note: this relies on the Node.js process staying alive
 * after the response is sent, which holds on a persistent Node server
 * (Render/Railway/Fly) but NOT on classic serverless functions that
 * freeze immediately after responding. See README for the deployment
 * rationale.
 */
export async function runKitGenerationJob(params: {
  kitId: string;
  jd: string;
  companyUrl: string;
  days: number;
}) {
  const { kitId, jd, companyUrl, days } = params;
  const supabase = createServiceClient();

  const setStatus = async (fields: Record<string, unknown>) => {
    await supabase.from("kits").update(fields).eq("id", kitId);
  };

  try {
    await setStatus({ status: "researching", progress_step: "Starting up" });

    const { kit, context } = await runPipeline({
      jd,
      companyUrl,
      days,
      onProgress: async (step) => {
        const status = step.toLowerCase().includes("question") || step.toLowerCase().includes("coverage") || step.toLowerCase().includes("flashcard") || step.toLowerCase().includes("schedule")
          ? "generating"
          : "researching";
        await setStatus({ status, progress_step: step });
      },
    });

    await setStatus({
      status: "ready",
      progress_step: null,
      error_message: null,
      kit_data: kit,
      title: `${kit.role.title} · ${kit.source.company}`,
      generation_context: context,
    });
  } catch (err) {
    const message =
      err instanceof PipelineError ? `${err.code}: ${err.message}` : err instanceof Error ? err.message : String(err);
    await setStatus({ status: "failed", progress_step: null, error_message: message });
  }
}
