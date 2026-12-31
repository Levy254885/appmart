import { CategoryManager } from "@/components/admin/CategoryManager";
import { SeedCategories } from "@/components/admin/SeedCategories";
import { requireAdmin } from "@/lib/auth/server";
import { ensureCategories } from "@/services/admin/default-categories";
import { listAllCategories } from "@/services/admin/categories";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const admin = await requireAdmin();
  await ensureCategories(admin.uid); // empty store: add the standard categories automatically
  const categories = await listAllCategories();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Categories</h1>
      <SeedCategories />
      <CategoryManager categories={categories} />
    </div>
  );
}
