import { BundleManager } from "@/components/admin/BundleManager";
import { listBundles } from "@/services/admin/bundles";
import { listAdminProducts } from "@/services/admin/products";

export const metadata = { title: "Bundles" };

export default async function Page() {
  const [bundles, products] = await Promise.all([listBundles(), listAdminProducts()]);
  const options = products.filter((p) => p.status === "published").map((p) => ({ id: p.id, name: p.name, price: p.sellingPrice, currency: p.currency, variations: (p.variations ?? []).map((v) => ({ id: v.id, label: Object.values(v.attributes).join(" / "), price: v.price })) }));
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Product bundles</h1>
      <BundleManager bundles={bundles} products={options} />
    </div>
  );
}
