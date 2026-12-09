/**
 * Hand-off of "new kit" form inputs between pages (e.g. from a failed kit's
 * "Edit inputs" button to /kits/new). sessionStorage only: it stays in this
 * tab and is cleared once read.
 */
export interface KitDraft {
  jd: string;
  company_url: string;
  days: number;
}

const KEY = "prepkit:new-kit-draft";

export function saveDraft(draft: KitDraft) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(draft));
  } catch {
    // storage unavailable (private mode etc.) — the user can still type it again
  }
}

export function takeDraft(): KitDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const parsed = JSON.parse(raw);
    if (typeof parsed?.jd !== "string" || typeof parsed?.company_url !== "string") return null;
    return { jd: parsed.jd, company_url: parsed.company_url, days: Number(parsed.days) || 5 };
  } catch {
    return null;
  }
}
