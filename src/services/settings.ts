import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { memo } from "@/lib/utils/memo";
import type { PublicSettings } from "@/types/admin";

const EMPTY: PublicSettings = { announcements: [], reviewPhotos: false, business: {} };

/** Storefront-safe settings (settings/public). Never throws: the shop renders without them. */
export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    const d = await memo("public-settings", 60_000, async () => (await adminDb().collection("settings").doc("public").get()).data());
    if (!d) return EMPTY;
    return {
      announcements: Array.isArray(d.announcements) ? d.announcements.filter((x: unknown): x is string => typeof x === "string") : [],
      reviewPhotos: d.reviewPhotos === true,
      business: d.business ?? {},
    };
  } catch (err) {
    console.error("[settings] read failed:", err instanceof Error ? err.message : err);
    return EMPTY;
  }
}
