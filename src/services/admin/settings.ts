import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { dataOf } from "@/lib/firebase/serialize";
import type { SettingsInput } from "@/lib/validation/admin";
import { audit } from "@/services/admin/audit";

export async function savePublicSettings(i: SettingsInput, uid: string) {
  // set() without merge so a cleared field is actually removed.
  await adminDb().collection("settings").doc("public").set({
    announcements: i.announcements,
    reviewPhotos: i.reviewPhotos,
    business: dataOf(i.business),
    updatedAt: FieldValue.serverTimestamp(),
  });
  await audit({ actorUid: uid, action: "settings.update", entity: "settings", entityId: "public" });
}
