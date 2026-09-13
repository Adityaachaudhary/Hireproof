export type PipelineErrorCode =
  | "COMPANY_UNREACHABLE"
  | "NO_HIRING_INFO_FOUND"
  | "LLM_INVALID_OUTPUT"
  | "LLM_AUTH_ERROR"
  | "LLM_RATE_LIMITED"
  | "VALIDATION_FAILED"
  | "UNKNOWN_ERROR";

export class PipelineError extends Error {
  code: PipelineErrorCode;
  cause_detail?: unknown;

  constructor(code: PipelineErrorCode, message: string, cause_detail?: unknown) {
    super(message);
    this.name = "PipelineError";
    this.code = code;
    this.cause_detail = cause_detail;
  }
}

/** A source (page or search result) that could not be retrieved. Recorded, not fatal. */
export interface SkippedSource {
  url: string;
  reason: string;
}
