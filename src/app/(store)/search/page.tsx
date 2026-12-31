import type { Metadata } from "next";
import { TrackEvent } from "@/components/TrackEvent";
import { ProductListing } from "@/components/products/ProductListing";
import { parseListingParams } from "@/lib/validation/listing";
import { listProducts } from "@/services/catalog";
import { recordSearch } from "@/services/search-terms";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = parseListingParams(await searchParams);
  const result = await listProducts(params);
  if (params.q && params.page === 1 && result.total > 0) await recordSearch(params.q);
  return (
    <>
      {params.q && <TrackEvent key={params.q} event={{ type: "search", term: params.q }} />}
    <ProductListing
      title={params.q ? `Results for “${params.q}”` : "All products"}
      basePath="/search"
      params={params}
      result={result}
      emptyMessage="Check the spelling, try a more general word, or clear some filters."
    />
    </>
  );
}
