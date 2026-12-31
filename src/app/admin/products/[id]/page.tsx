import { notFound } from "next/navigation";
import { ProductForm } from "@/components/admin/ProductForm";
import { requireAdmin } from "@/lib/auth/server";
import { ensureCategories } from "@/services/admin/default-categories";
import { listAllCategories, listSupplierOptions } from "@/services/admin/categories";
import { getAdminProduct } from "@/services/admin/products";

export const metadata = { title: "Edit product" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const product = await getAdminProduct((await params).id);
  if (!product) notFound();
  await ensureCategories((await requireAdmin()).uid);
  const [categories, suppliers] = await Promise.all([listAllCategories(), listSupplierOptions()]);
  return <ProductForm product={product} categories={categories} suppliers={suppliers} />;
}
