import { CouponManager } from "@/components/admin/CouponManager";
import { PromotionManager } from "@/components/admin/PromotionManager";
import { listAllCategories } from "@/services/admin/categories";
import { listCoupons } from "@/services/admin/coupons";
import { listPromotions } from "@/services/admin/promotions";

export const metadata = { title: "Promotions" };

export default async function Page() {
  const [coupons, promotions, categories] = await Promise.all([listCoupons(), listPromotions(), listAllCategories()]);
  return (
    <div className="space-y-6">
      <h1 className="text-lg font-bold">Promotions</h1>
      <PromotionManager promotions={promotions} categories={categories} />
      <div className="space-y-3"><h2 className="text-base font-bold">Coupons and discount codes</h2><CouponManager coupons={coupons} /></div>
      <p className="text-xs text-muted">Bundles, referral codes and affiliate links have their own pages in the sidebar. Order of discounts at checkout: item price (flash sale or category promotion, whichever is lowest), then bundles, then one coupon or referral code.</p>
    </div>
  );
}
