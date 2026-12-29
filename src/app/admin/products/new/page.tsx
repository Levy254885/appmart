import { ProductForm } from "@/components/admin/ProductForm";
import { listAllCategories, listSupplierOptions } from "@/services/admin/categories";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  const [categories, suppliers] = await Promise.all([listAllCategories(), listSupplierOptions()]);
  return <ProductForm categories={categories} suppliers={suppliers} />;
}
