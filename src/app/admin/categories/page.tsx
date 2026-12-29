import { CategoryManager } from "@/components/admin/CategoryManager";
import { listAllCategories } from "@/services/admin/categories";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const categories = await listAllCategories();
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Categories</h1>
      <CategoryManager categories={categories} />
    </div>
  );
}
