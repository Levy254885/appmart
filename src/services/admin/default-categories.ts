import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { defaultCategories } from "@/config/default-categories";
import { adminDb } from "@/lib/firebase/admin";
import { audit } from "@/services/admin/audit";

/**
 * Adds the standard categories that do not exist yet (matched by slug). Never edits or deletes anything, so it is safe
 * to run again, and it reuses the id of a category you already made by hand with the same slug.
 */
export async function seedDefaultCategories(actorUid: string): Promise<{ created: number; existing: number }> {
  const db = adminDb();
  const snap = await db.collection("categories").select("slug").get();
  const idBySlug = new Map(snap.docs.map((d) => [String(d.get("slug")), d.id]));
  const list = defaultCategories();
  const writes: Array<{ id: string; data: Record<string, unknown> }> = [];

  for (const c of list) {
    if (idBySlug.has(c.slug)) continue;
    const parentId = c.parentSlug ? idBySlug.get(c.parentSlug) ?? c.parentSlug : undefined;
    idBySlug.set(c.slug, c.slug);
    writes.push({ id: c.slug, data: { name: c.name, slug: c.slug, order: c.order, active: true, ...(parentId ? { parentId } : {}), createdAt: FieldValue.serverTimestamp() } });
  }
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const w of writes.slice(i, i + 400)) batch.set(db.collection("categories").doc(w.id), w.data);
    await batch.commit();
  }
  if (writes.length) await audit({ actorUid, action: "category.seed_defaults", entity: "category", entityId: "defaults", summary: `${writes.length} added` });
  return { created: writes.length, existing: list.length - writes.length };
}

/** First-run convenience: an empty store gets the standard categories the first time an admin opens a category screen. */
export async function ensureCategories(actorUid: string): Promise<void> {
  try {
    const any = await adminDb().collection("categories").limit(1).get();
    if (any.empty) await seedDefaultCategories(actorUid);
  } catch (err) {
    console.error("[categories] first-run seed failed:", err instanceof Error ? err.message : err);
  }
}
