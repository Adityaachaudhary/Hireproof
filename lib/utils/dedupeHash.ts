import { createHash } from "node:crypto";

/** Normalizes and hashes (jd + company_url) so resubmitting the same pair is detected. */
export function computeDedupeHash(jd: string, companyUrl: string): string {
  const normalized = `${jd.trim().toLowerCase()}::${companyUrl.trim().toLowerCase().replace(/\/+$/, "")}`;
  return createHash("sha256").update(normalized).digest("hex");
}
