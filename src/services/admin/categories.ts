import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { deleteImage } from "@/lib/cloudinary/server";
import { ApiError } from "@/lib/utils/errors";
import type { CategoryInput } from "@/lib/validation/product";
import { audit } from "@/services/admin/audit";
import type { AdminCategory } from "@/types/admin";
import { FieldValue } from "firebase-admin/firestore";

const col = () => adminDb().collection("categories");

export async function listAllCategories(): Promise<AdminCategory[]> {
  const snap = await col().orderBy("order").get();
  return snap.docs.map((d) => {
    const x = d.data();
    return { id: d.id, name: x.name, slug: x.slug, parentId: x.parentId, order: x.order ?? 0, image: x.image, active: x.active !== false };
  });
}

async function validate(input: CategoryInput, id?: string) {
  const clash = await col().where("slug", "==", input.slug).limit(2).get();
  if (clash.docs.some((d) => d.id !== id)) throw new ApiError(409, "Another category already uses this slug");
  if (input.parentId) {
    if (input.parentId === id) throw new ApiError(400, "A category cannot be its own parent");
    const parent = await col().doc(input.parentId).get();
    if (!parent.exists) throw new ApiError(400, "Parent category does not exist");
    if (parent.data()?.parentId) throw new ApiError(400, "Only two levels are supported: a subcategory cannot have children");
    if (id) {
      const kids = await col().where("parentId", "==", id).limit(1).get();
      if (!kids.empty) throw new ApiError(400, "This category has subcategories, so it cannot become a subcategory");
    }
  }
}

export async function createCategory(input: CategoryInput, actorUid: string) {
  await validate(input);
  const ref = await col().add({
    name: input.name, slug: input.slug, order: input.order, active: input.active,
    ...(input.parentId ? { parentId: input.parentId } : {}),
    ...(input.image ? { image: input.image } : {}),
    createdAt: FieldValue.serverTimestamp(),
  });
  await audit({ actorUid, action: "category.create", entity: "category", entityId: ref.id, summary: input.name });
  return { id: ref.id };
}

export async function updateCategory(id: string, input: CategoryInput, actorUid: string) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Category not found");
  await validate(input, id);
  const oldImage = snap.data()?.image as { publicId: string } | undefined;
  await ref.update({
    name: input.name, slug: input.slug, order: input.order, active: input.active,
    parentId: input.parentId ?? FieldValue.delete(),
    image: input.image ?? FieldValue.delete(),
  });
  await audit({ actorUid, action: "category.update", entity: "category", entityId: id, summary: input.name });
  if (oldImage && oldImage.publicId !== input.image?.publicId) await deleteImage(oldImage.publicId).catch(() => undefined);
}

export async function deleteCategory(id: string, actorUid: string) {
  const ref = col().doc(id);
  const snap = await ref.get();
  if (!snap.exists) throw new ApiError(404, "Category not found");
  const [kids, inCat, inSub] = await Promise.all([
    col().where("parentId", "==", id).limit(1).get(),
    adminDb().collection("products").where("categoryId", "==", id).limit(1).get(),
    adminDb().collection("products").where("subcategoryId", "==", id).limit(1).get(),
  ]);
  if (!kids.empty) throw new ApiError(409, "Remove or move its subcategories first");
  if (!inCat.empty || !inSub.empty) throw new ApiError(409, "Products still use this category. Move them first, or hide the category instead.");
  await ref.delete();
  await audit({ actorUid, action: "category.delete", entity: "category", entityId: id, summary: String(snap.data()?.name ?? "") });
  const img = snap.data()?.image as { publicId: string } | undefined;
  if (img) await deleteImage(img.publicId).catch(() => undefined);
}

export async function listSupplierOptions(): Promise<Array<{ id: string; name: string }>> {
  const snap = await adminDb().collection("suppliers").limit(200).get();
  return snap.docs.map((d) => ({ id: d.id, name: String(d.data().name ?? d.id) })).sort((a, b) => a.name.localeCompare(b.name));
}
