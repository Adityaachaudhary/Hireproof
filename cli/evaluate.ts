#!/usr/bin/env tsx
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createLimiter } from "../lib/utils/concurrencyLimit";
import { loadEnvFiles } from "../lib/loadEnv";

loadEnvFiles();

// Imported AFTER env is loaded, since these modules read process.env.GROQ_API_KEY at call time (not import time), so ordering here is just for clarity.
import { runPipeline } from "../lib/pipeline/orchestrator";
import { BatchCaseSchema, type BatchOutput, type BatchKitResult } from "../types/kit";
import { PipelineError } from "../lib/pipeline/errors";

const CONCURRENCY = 2; // balances throughput against Groq's free-tier tokens-per-minute limit

interface Args {
  input: string;
  output: string;
}

function parseArgs(argv: string[]): Args {
  let input: string | undefined;
  let output: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--input") input = argv[i + 1];
    if (argv[i] === "--output") output = argv[i + 1];
  }
  if (!input || !output) {
    console.error("Usage: npm run evaluate -- --input <cases.json> --output <kits.json>");
    process.exit(1);
  }
  return { input, output };
}

async function main() {
  const { input, output } = parseArgs(process.argv.slice(2));

  const raw = JSON.parse(readFileSync(resolve(input), "utf-8"));
  if (!Array.isArray(raw)) {
    console.error("Input file must contain a JSON array of cases.");
    process.exit(1);
  }

  const cases = raw.map((c, idx) => {
    const parsed = BatchCaseSchema.safeParse(c);
    if (!parsed.success) {
      console.error(`Case at index ${idx} is malformed:`, parsed.error.issues);
      process.exit(1);
    }
    return parsed.data;
  });

  console.log(`Running ${cases.length} case(s) with concurrency ${CONCURRENCY}...`);
  const limit = createLimiter(CONCURRENCY);
  const startedAt = Date.now();

  const results: BatchKitResult[] = await Promise.all(
    cases.map((c) =>
      limit(async (): Promise<BatchKitResult> => {
        const caseStart = Date.now();
        try {
          const { kit, skipped } = await runPipeline({
            jd: c.jd,
            companyUrl: c.company_url,
            days: c.days,
          });
          if (skipped.length > 0) {
            console.log(
              `[${c.id}] completed with ${skipped.length} skipped source(s) in ${
                ((Date.now() - caseStart) / 1000).toFixed(1)
              }s`
            );
          } else {
            console.log(`[${c.id}] completed in ${((Date.now() - caseStart) / 1000).toFixed(1)}s`);
          }
          return { id: c.id, status: "ok", kit, error: null };
        } catch (err) {
          const pipelineErr =
            err instanceof PipelineError
              ? err
              : new PipelineError("UNKNOWN_ERROR", err instanceof Error ? err.message : String(err));
          console.error(`[${c.id}] FAILED: ${pipelineErr.code} — ${pipelineErr.message}`);
          return {
            id: c.id,
            status: "failed",
            kit: null,
            error: { code: pipelineErr.code, message: pipelineErr.message },
          };
        }
      })
    )
  );

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`All cases finished in ${elapsedSec}s.`);

  const batchOutput: BatchOutput = {
    version: "1.0",
    generated_at: new Date().toISOString(),
    kits: results,
  };

  writeFileSync(resolve(output), JSON.stringify(batchOutput, null, 2), "utf-8");
  console.log(`Wrote ${results.length} result(s) to ${output}`);

  const failedCount = results.filter((r) => r.status === "failed").length;
  if (failedCount > 0) {
    console.log(`${failedCount} case(s) failed — see error codes in the output file.`);
  }
}

main().catch((err) => {
  console.error("Fatal error running batch evaluation:", err);
  process.exit(1);
});
