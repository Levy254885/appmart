import type { Metadata } from "next";
import { BundleCard } from "@/components/products/BundleCard";
import { Container } from "@/components/ui/Container";
import { listBundleDisplays } from "@/services/bundles";

export const metadata: Metadata = { title: "Bundle deals", alternates: { canonical: "/bundles" } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const bundles = await listBundleDisplays();
  return (
    <Container className="py-4">
      <h1 className="mb-3 text-lg font-bold">Bundle deals</h1>
      {bundles.length === 0 ? <div className="rounded-card bg-white p-8 text-center"><p className="font-semibold">No bundle deals right now</p><p className="mt-1 text-sm text-muted">Check back soon.</p></div> : <div className="grid gap-3 md:grid-cols-2">{bundles.map((b) => <BundleCard key={b.id} bundle={b} />)}</div>}
      <p className="mt-3 text-xs text-muted">The bundle price is applied automatically in your cart when it contains every item in the set.</p>
    </Container>
  );
}
