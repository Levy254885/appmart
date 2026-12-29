import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { memo } from "@/lib/utils/memo";
import { normalizeSearchTerm, termDocId } from "@/lib/search/terms";

/** Counts a phrase only when it returned results, so typos and junk never become "popular". */
export async function recordSearch(raw: string) {
  const term = normalizeSearchTerm(raw);
  if (!term) return;
  await adminDb().collection("search_terms").doc(termDocId(term)).set({ term, count: FieldValue.increment(1), updatedAt: FieldValue.serverTimestamp() }, { merge: true }).catch(() => undefined);
}

export async function popularSearches(limit = 8): Promise<string[]> {
  try {
    return await memo(`popular:${limit}`, 600_000, async () => {
      const snap = await adminDb().collection("search_terms").orderBy("count", "desc").limit(limit).get();
      return snap.docs.map((d) => String(d.get("term")));
    });
  } catch { return []; }
}
