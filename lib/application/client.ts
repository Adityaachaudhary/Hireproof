import type { ApplicationInfo, ApplicationPatch } from "@/types/application";
import { localDay } from "@/lib/practice/dates";

/**
 * Saves application fields for a kit (browser only). Resolves with the saved
 * application, or rejects with a user-facing message.
 */
export async function saveApplication(kitId: string, patch: ApplicationPatch): Promise<ApplicationInfo> {
  let res: Response;
  try {
    res = await fetch(`/api/kits/${kitId}/application`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...patch, today: localDay() }),
    });
  } catch {
    throw new Error("Network error — the change wasn't saved.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.application) {
    throw new Error(data?.error?.message ?? "Couldn't save the change — please try again.");
  }
  return data.application as ApplicationInfo;
}
