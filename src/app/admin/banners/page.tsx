import { BannerManager } from "@/components/admin/BannerManager";
import { listBanners } from "@/services/admin/banners";

export const metadata = { title: "Banners" };

export default async function Page() {
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Homepage banners</h1>
      <BannerManager banners={await listBanners()} />
    </div>
  );
}
