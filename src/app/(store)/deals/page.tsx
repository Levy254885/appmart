import type { Metadata } from "next";
import { FlashSaleSection } from "@/components/storefront/FlashSaleSection";
import { ProductListing } from "@/components/products/ProductListing";
import { parseListingParams } from "@/lib/validation/listing";
import { getActiveFlashSale, listProducts } from "@/services/catalog";

export const metadata: Metadata = { title: "Deals" };

export default async function DealsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const parsed = parseListingParams(await searchParams);
  const params = { ...parsed, sale: "1" as const, sort: parsed.sort === "popularity" ? ("discount" as const) : parsed.sort };
  const [sale, result] = await Promise.all([getActiveFlashSale(), listProducts(params)]);
  return (
    <>
      {sale && <div className="mx-auto max-w-[1200px] px-3 sm:px-4"><FlashSaleSection sale={sale} /></div>}
      <ProductListing title="Deals" basePath="/deals" params={params} result={result} emptyMessage="No discounted products right now. Check back soon." />
    </>
  );
}
