import { FlashSaleManager } from "@/components/admin/FlashSaleManager";
import { listAdminProducts } from "@/services/admin/products";
import { listFlashSales } from "@/services/admin/flash-sales";

export const metadata = { title: "Flash sales" };

export default async function Page() {
  const [sales, products] = await Promise.all([listFlashSales(), listAdminProducts()]);
  const options = products.filter((p) => p.status === "published").map((p) => ({ id: p.id, name: p.name, price: p.sellingPrice, currency: p.currency }));
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Flash sales</h1>
      <FlashSaleManager sales={sales} products={options} />
      <p className="text-xs text-muted">The storefront shows the active sale that ends soonest. Sale prices will be enforced server-side at checkout in Phase 5.</p>
    </div>
  );
}
