import { PipelineError } from "./errors";

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  onRetry?: (attempt: number, err: unknown) => void;
}

/**
 * Exponential backoff with jitter. Groq's free tier rate-limits on tokens
 * per minute (not just requests) — a burst of question-generation calls
 * can trip this mid-pipeline. We treat 429s and network timeouts as
 * retryable, everything else fails fast.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  opts: RetryOptions = {}
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 4;
  const baseDelayMs = opts.baseDelayMs ?? 800;

  let lastErr: unknown;
  let attemptsMade = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    attemptsMade = attempt;
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const retryable = isRetryable(err);
      if (!retryable || attempt === maxAttempts) break;
      opts.onRetry?.(attempt, err);
      const jitter = Math.random() * 250;
      const delay = baseDelayMs * 2 ** (attempt - 1) + jitter;
      await sleep(delay);
    }
  }

  if (lastErr instanceof PipelineError) throw lastErr;

  const status = getStatus(lastErr);
  const originalMessage = lastErr instanceof Error ? lastErr.message : String(lastErr);
  const attemptsWord = attemptsMade === 1 ? "attempt" : "attempts";

  if (status === 401 || status === 403) {
    throw new PipelineError(
      "LLM_AUTH_ERROR",
      `Authentication rejected by the LLM provider (checked, did not retry — auth errors aren't transient): ${originalMessage}. Check that your API key is set correctly and hasn't been revoked.`,
      lastErr
    );
  }

  if (attemptsMade < maxAttempts) {
    throw new PipelineError(
      "UNKNOWN_ERROR",
      `Failed after ${attemptsMade} ${attemptsWord} (non-retryable error, did not continue retrying): ${originalMessage}`,
      lastErr
    );
  }

  throw new PipelineError(
    "LLM_RATE_LIMITED",
    `Gave up after ${attemptsMade} ${attemptsWord}: ${originalMessage}`,
    lastErr
  );
}

function getStatus(err: unknown): number | undefined {
  return (err as { status?: number; statusCode?: number })?.status ??
    (err as { status?: number; statusCode?: number })?.statusCode;
}

function isRetryable(err: unknown): boolean {
  const status = getStatus(err);
  if (status === 401 || status === 403) return false;
  if (status === 429) return true;
  if (status && status >= 500) return true;
  const code = (err as { code?: string })?.code;
  if (code === "ETIMEDOUT" || code === "ECONNRESET" || code === "ENOTFOUND") return true;
  const message = String((err as Error)?.message ?? "").toLowerCase();
  if (message.includes("timeout") || message.includes("rate limit")) return true;
  return false;
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
