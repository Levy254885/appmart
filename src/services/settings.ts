import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { cached } from "@/lib/utils/cache";
import type { PublicSettings } from "@/types/admin";

const EMPTY: PublicSettings = { announcements: [], reviewPhotos: false, business: {} };

/** Storefront-safe settings (settings/public). Never throws: the shop renders without them. */
export async function getPublicSettings(): Promise<PublicSettings> {
  try {
    const d = await cached(["public-settings"], 120, async () => (await adminDb().collection("settings").doc("public").get()).data());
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
