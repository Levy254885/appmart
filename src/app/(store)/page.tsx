import { Container } from "@/components/ui/Container";
import { HeroCarousel } from "@/components/storefront/HeroCarousel";
import { FlashSaleSection } from "@/components/storefront/FlashSaleSection";
import { RecommendedRail } from "@/components/storefront/RecommendedRail";
import { BundleCard } from "@/components/products/BundleCard";
import { listBundleDisplays } from "@/services/bundles";
import Link from "next/link";
import { ProductRail } from "@/components/storefront/ProductRail";
import { PopularCategories } from "@/components/storefront/PopularCategories";
import { getActiveFlashSale, getBanners, getCategoriesWithProducts, getRail } from "@/services/catalog";

// Cached page: served instantly to everyone, rebuilt in the background every minute and immediately after any admin change.
export const revalidate = 60;
export const metadata = { alternates: { canonical: "/" } };

export default async function HomePage() {
  const [banners, categories, sale, trending, bestSellers, newest, topDeals, frequent, bundles] = await Promise.all([
    getBanners(),
    getCategoriesWithProducts(),
    getActiveFlashSale(),
    getRail("trending"),
    getRail("bestSellers"),
    getRail("newest"),
    getRail("topDeals"),
    getRail("frequentlyPurchased"),
    listBundleDisplays(),
  ]);

  const nothing = !banners.length && !sale && !trending.length && !bestSellers.length && !newest.length && !topDeals.length && !bundles.length;

  return (
    <Container className="py-2">
      <HeroCarousel banners={banners} />
      <PopularCategories categories={categories} />
      {sale && <FlashSaleSection sale={sale} />}
      <ProductRail title="Trending now" products={trending} />
      <ProductRail title="Best sellers" href="/search?sort=popularity" products={bestSellers} />
      <ProductRail title="Top deals" href="/deals" products={topDeals} />
      <RecommendedRail />
      <ProductRail title="Frequently purchased" products={frequent} />
      {bundles.length > 0 && (
        <section className="py-3" aria-label="Bundle deals">
          <div className="flex items-center justify-between bg-brand px-3 py-2 text-white"><h2 className="text-base font-bold sm:text-lg">Bundle deals</h2><Link href="/bundles" className="text-sm font-semibold hover:underline">See all ›</Link></div>
          <div className="grid gap-2 bg-white p-2 md:grid-cols-2">{bundles.slice(0, 2).map((b) => <BundleCard key={b.id} bundle={b} />)}</div>
        </section>
      )}
      <ProductRail title="Recently added" href="/search?sort=newest" products={newest} />
      {nothing && (
        <div className="my-6 rounded-card bg-white p-8 text-center">
          <h1 className="font-bold">The store is being stocked</h1>
          <p className="mt-1 text-sm text-muted">Products, banners and deals appear here once they are published.</p>
        </div>
      )}
    </Container>
  );
}
