import { ShippingManager } from "@/components/admin/ShippingManager";
import { listAllShippingMethods } from "@/services/checkout/config";

export const metadata = { title: "Shipping" };

export default async function Page() {
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Shipping</h1>
      <ShippingManager methods={await listAllShippingMethods()} />
      <p className="text-xs text-muted">A method only applies when its currency matches the currency of the products in the cart. Countries with no active method are not served. Only add destinations your couriers or suppliers can actually deliver to.</p>
    </div>
  );
}
