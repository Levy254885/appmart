import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/auth/server";
import { ensureCategories } from "@/services/admin/default-categories";
import { listAllCategories, listSupplierOptions } from "@/services/admin/categories";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  await ensureCategories((await requireAdmin()).uid);
  const [categories, suppliers] = await Promise.all([listAllCategories(), listSupplierOptions()]);
  return <ProductForm categories={categories} suppliers={suppliers} />;
}
