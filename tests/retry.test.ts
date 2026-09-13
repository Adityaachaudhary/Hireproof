import { describe, it, expect, vi } from "vitest";
import { withRetry } from "@/lib/pipeline/retry";
import { PipelineError } from "@/lib/pipeline/errors";

function rateLimitError() {
  const err = new Error("Too Many Requests") as Error & { status: number };
  err.status = 429;
  return err;
}

function serverError() {
  const err = new Error("Internal Server Error") as Error & { status: number };
  err.status = 500;
  return err;
}

function clientError() {
  const err = new Error("Bad Request") as Error & { status: number };
  err.status = 400;
  return err;
}

describe("withRetry", () => {
  it("returns the result immediately on first success", async () => {
    const fn = vi.fn().mockResolvedValue("ok");
    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("retries on 429 (rate limit) and eventually succeeds", async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(rateLimitError())
      .mockRejectedValueOnce(rateLimitError())
      .mockResolvedValue("recovered");

    const result = await withRetry(fn, { maxAttempts: 4, baseDelayMs: 1 });
    expect(result).toBe("recovered");
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("retries on 5xx server errors", async () => {
    const fn = vi.fn().mockRejectedValueOnce(serverError()).mockResolvedValue("ok");
    const result = await withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 });
    expect(result).toBe("ok");
  });

  it("gives up after maxAttempts and throws a PipelineError", async () => {
    const fn = vi.fn().mockRejectedValue(rateLimitError());
    await expect(withRetry(fn, { maxAttempts: 3, baseDelayMs: 1 })).rejects.toThrow(PipelineError);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("does NOT retry on a non-retryable client error (e.g. 400) — fails fast", async () => {
    const fn = vi.fn().mockRejectedValue(clientError());
    await expect(withRetry(fn, { maxAttempts: 4, baseDelayMs: 1 })).rejects.toThrow();
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("calls onRetry with the attempt number on each retry", async () => {
    const onRetry = vi.fn();
    const fn = vi.fn().mockRejectedValueOnce(rateLimitError()).mockResolvedValue("ok");
    await withRetry(fn, { maxAttempts: 3, baseDelayMs: 1, onRetry });
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledWith(1, expect.anything());
  });
});
