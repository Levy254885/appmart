import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { pageDef } from "@/config/pages";
import { ApiError } from "@/lib/utils/errors";

export interface PageDoc { title: string; body: string; published: boolean }
const col = () => adminDb().collection("pages");

export async function getPage(slug: string): Promise<PageDoc | null> {
  try {
    const d = (await col().doc(slug).get()).data();
    return d ? { title: String(d.title ?? ""), body: String(d.body ?? ""), published: Boolean(d.published) } : null;
  } catch (err) {
    console.error("[pages]", err instanceof Error ? err.message : err);
    return null;
  }
}

export async function listPageDocs(): Promise<Map<string, PageDoc>> {
  const snap = await col().limit(50).get();
  return new Map(snap.docs.map((d) => [d.id, { title: String(d.get("title") ?? ""), body: String(d.get("body") ?? ""), published: Boolean(d.get("published")) }]));
}

export async function savePage(slug: string, input: PageDoc, uid: string) {
  if (!pageDef(slug)) throw new ApiError(404, "Unknown page");
  await col().doc(slug).set({ ...input, updatedAt: FieldValue.serverTimestamp(), updatedBy: uid });
  await adminDb().collection("audit_logs").add({ actorUid: uid, action: "page.save", entity: "page", entityId: slug, createdAt: FieldValue.serverTimestamp() });
}
