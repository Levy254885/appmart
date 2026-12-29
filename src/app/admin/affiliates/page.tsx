import { AffiliateManager } from "@/components/admin/AffiliateManager";
import { siteConfig } from "@/config/site";
import { listAffiliates, listCommissions } from "@/services/admin/affiliates";

export const metadata = { title: "Affiliates" };

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const [affiliates, commissions] = await Promise.all([listAffiliates(), listCommissions(status)]);
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Affiliates and commissions</h1>
      <AffiliateManager affiliates={affiliates} commissions={commissions} siteUrl={siteConfig.url.replace(/\/$/, "")} />
    </div>
  );
}
