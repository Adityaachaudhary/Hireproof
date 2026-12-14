import type { Requirement } from "@/types/kit";
import type { FitMatch, RequirementFit } from "@/types/gap";

/**
 * Stable fingerprint of the requirements an analysis was run against
 * (FNV-1a, 32-bit, hex). Isomorphic — runs in the browser too, so the UI
 * can tell when an analysis has gone stale.
 */
export function fingerprintRequirements(requirements: Pick<Requirement, "id" | "text">[]): string {
  const canonical = [...requirements]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((r) => `${r.id}\u0000${r.text.trim()}`)
    .join("\u0001");
  let hash = 0x811c9dc5;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, "0");
}

const MATCH_VALUE: Record<Exclude<FitMatch, "unassessed">, number> = {
  strong: 1,
  partial: 0.5,
  missing: 0,
};

/**
 * Weighted fit score, 0–100. Must-haves count double. Unassessed items are
 * left out entirely (neither credit nor penalty). Null if nothing assessed.
 */
export function computeFitScore(items: RequirementFit[], requirements: Requirement[]): number | null {
  const priority = new Map(requirements.map((r) => [r.id, r.priority]));
  let earned = 0;
  let possible = 0;
  for (const item of items) {
    if (item.match === "unassessed") continue;
    const weight = priority.get(item.requirement_id) === "must" ? 2 : 1;
    earned += MATCH_VALUE[item.match] * weight;
    possible += weight;
  }
  if (possible === 0) return null;
  return Math.round((earned / possible) * 100);
}

export function countByMatch(items: RequirementFit[]): Record<FitMatch, number> {
  const counts: Record<FitMatch, number> = { strong: 0, partial: 0, missing: 0, unassessed: 0 };
  for (const item of items) counts[item.match]++;
  return counts;
}
