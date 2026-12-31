import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "@/lib/firebase/admin";
import { deleteImage, cloudImagePrefix } from "@/lib/cloudinary/server";
import { dataOf, patchOf, toIso, ts } from "@/lib/firebase/serialize";
import { ApiError } from "@/lib/utils/errors";
import type { BannerInput } from "@/lib/validation/admin";
import { audit } from "@/services/admin/audit";
import type { AdminBanner } from "@/types/admin";

const col = () => adminDb().collection("banners");
type Ref = { publicId: string } | undefined;

function check(i: BannerInput) {
  const prefix = cloudImagePrefix();
  for (const img of [i.desktop, i.mobile]) if (img && !img.url.startsWith(prefix)) throw new ApiError(400, "Images must come from this store's Cloudinary account");
}
const fields = (i: BannerInput) => ({
  title: i.title, subtitle: i.subtitle, href: i.href, desktop: i.desktop, mobile: i.mobile,
  order: i.order, active: i.active, startsAt: ts(i.startsAt), endsAt: ts(i.endsAt),
});
const purge = (ids: Array<string | undefined>) =>
  Promise.all(ids.filter((x): x is string => Boolean(x)).map((p) => deleteImage(p).catch((e) => console.error("[cloudinary] cleanup", p, e instanceof Error ? e.message : e))));

export async function listBanners(): Promise<AdminBanner[]> {
  const snap = await col().orderBy("order").get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, title: x.title, subtitle: x.subtitle, href: x.href, desktop: x.desktop, mobile: x.mobile, order: x.order ?? 0, active: x.active !== false, startsAt: toIso(x.startsAt), endsAt: toIso(x.endsAt) };
  });
}

export async function createBanner(i: BannerInput, uid: string) {
  check(i);
  const ref = await col().add({ ...dataOf(fields(i)), createdAt: FieldValue.serverTimestamp() });
  await audit({ actorUid: uid, action: "banner.create", entity: "banner", entityId: ref.id, summary: i.title });
  return { id: ref.id };
}

export async function updateBanner(id: string, i: BannerInput, uid: string) {
  check(i);
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Banner not found");
  const old = snap.data()!;
  await ref.update(patchOf(fields(i)));
  await audit({ actorUid: uid, action: "banner.update", entity: "banner", entityId: id, summary: i.title });
  const keep = new Set([i.desktop.publicId, i.mobile?.publicId]);
  await purge([(old.desktop as Ref)?.publicId, (old.mobile as Ref)?.publicId].filter((p) => p && !keep.has(p)));
}

export async function deleteBanner(id: string, uid: string) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Banner not found");
  await ref.delete();
  await audit({ actorUid: uid, action: "banner.delete", entity: "banner", entityId: id, summary: String(snap.data()?.title ?? "") });
  await purge([(snap.data()?.desktop as Ref)?.publicId, (snap.data()?.mobile as Ref)?.publicId]);
}
