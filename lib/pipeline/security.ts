import { PipelineError } from "./errors";

const MAX_CONTENT_BYTES = 3 * 1024 * 1024; // 3MB per page
const ALLOWED_CONTENT_TYPES = ["text/html", "application/xhtml+xml", "text/plain"];

// Private/loopback ranges we reject in production to prevent SSRF against
// internal infrastructure. Disabled when ALLOW_LOCAL_FETCH=true, which the
// batch CLI sets because Appendix B's test fixtures are served from
// http://localhost:PORT on purpose.
const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^0\.0\.0\.0$/,
  /^169\.254\./, // link-local / cloud metadata range
  /^::1$/,
  /^0:0:0:0:0:0:0:1$/i,
  /^fe80:/i, // IPv6 link-local
  /^fc/i, // IPv6 unique local (fc00::/7)
  /^fd/i, // IPv6 unique local (fc00::/7)
  /^::ffff:(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|169\.254\.|0\.0\.0\.0)/i,
];

function normalizeHostname(hostname: string): string {
  const lower = hostname.toLowerCase().trim();
  // URL.hostname may include brackets for IPv6 literals.
  if (lower.startsWith("[") && lower.endsWith("]")) {
    return lower.slice(1, -1);
  }
  return lower;
}

export function isPrivateOrLoopbackHost(hostname: string): boolean {
  const normalized = normalizeHostname(hostname);
  if (normalized === "localhost" || normalized.endsWith(".localhost")) return true;
  return PRIVATE_HOST_PATTERNS.some((re) => re.test(normalized));
}

export function assertFetchableUrl(rawUrl: string): URL {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new PipelineError("COMPANY_UNREACHABLE", `Invalid URL: ${rawUrl}`);
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new PipelineError("COMPANY_UNREACHABLE", `Unsupported protocol: ${url.protocol}`);
  }

  const allowLocal = process.env.ALLOW_LOCAL_FETCH === "true";

  // Hard guard: ALLOW_LOCAL_FETCH must never be enabled in production.
  // A misconfigured deployment env var would otherwise silently open SSRF
  // against internal infrastructure (cloud metadata endpoints, etc.).
  if (allowLocal && process.env.NODE_ENV === "production") {
    throw new PipelineError(
      "COMPANY_UNREACHABLE",
      "ALLOW_LOCAL_FETCH=true is not permitted in production (NODE_ENV=production). " +
        "Remove it from your deployment environment variables."
    );
  }

  if (!allowLocal && isPrivateOrLoopbackHost(url.hostname)) {
    throw new PipelineError(
      "COMPANY_UNREACHABLE",
      `Refusing to fetch private/loopback address: ${url.hostname}`
    );
  }

  return url;
}

export function assertAllowedResponse(contentType: string | null, contentLength: string | null) {
  const type = ((contentType ?? "").split(";")[0] ?? "").trim().toLowerCase();
  if (type && !ALLOWED_CONTENT_TYPES.includes(type)) {
    throw new PipelineError(
      "COMPANY_UNREACHABLE",
      `Unexpected content-type "${type}", refusing to process`
    );
  }
  if (contentLength && Number(contentLength) > MAX_CONTENT_BYTES) {
    throw new PipelineError(
      "COMPANY_UNREACHABLE",
      `Response too large (${contentLength} bytes), refusing to process`
    );
  }
}

export { MAX_CONTENT_BYTES };
