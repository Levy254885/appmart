import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { TrackEvent } from "@/components/TrackEvent";
import { ProductGallery } from "@/components/products/ProductGallery";
import { PurchasePanel } from "@/components/products/PurchasePanel";
import { RecentlyViewed } from "@/components/products/RecentlyViewed";
import { ProductRail } from "@/components/storefront/ProductRail";
import { siteConfig } from "@/config/site";
import { breadcrumbJsonLd, productJsonLd, serializeJsonLd } from "@/lib/seo/jsonld";
import { getCategories, getProductBySlug, getRelatedProducts } from "@/services/catalog";
import { approvedReviews } from "@/services/reviews";
import { BundleCard } from "@/components/products/BundleCard";
import { DeliveryEstimate } from "@/components/products/DeliveryEstimate";
import { listBundleDisplays } from "@/services/bundles";
import { listAllShippingMethods } from "@/services/checkout/config";

export const revalidate = 60;
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  if (!p) return {};
  const image = p.images[0]?.url;
  return {
    title: p.seoTitle || p.name,
    description: p.seoDescription || p.shortDescription,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { title: p.seoTitle || p.name, description: p.seoDescription || p.shortDescription, images: image ? [image] : undefined },
  };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProductBySlug((await params).slug);
  if (!product) notFound();
  const [related, reviews, bundles, methods, cats] = await Promise.all([
    getRelatedProducts(product),
    approvedReviews(product.id),
    listBundleDisplays(product.id),
    listAllShippingMethods().then((m) => m.filter((x) => x.active)).catch(() => []),
    getCategories(),
  ]);
  const image = product.images[0]?.url ?? "/placeholder-product.svg";

  const cat = cats.find((c) => c.id === product.categoryId);
  const base = siteConfig.url.replace(/\/$/, "");
  const ld = [
    productJsonLd({ ...product, description: product.shortDescription || product.description }, siteConfig.url),
    breadcrumbJsonLd([{ name: "Home", url: base }, ...(cat ? [{ name: cat.name, url: `${base}/category/${cat.slug}` }] : []), { name: product.name, url: `${base}/products/${product.slug}` }]),
  ];

  return (
    <Container className="py-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ld) }} />
      <TrackEvent event={{ type: "view_item", currency: product.currency, value: product.sellingPrice, item: { id: product.id, name: product.name, price: product.sellingPrice } }} />
      <nav aria-label="Breadcrumb" className="mb-3 min-w-0 break-words text-sm text-muted">
        <Link href="/" className="hover:text-brand">Home</Link>{cat && <> / <Link href={`/category/${cat.slug}`} className="hover:text-brand">{cat.name}</Link></>} / <span className="text-ink">{product.name}</span>
      </nav>

      <div className="grid min-w-0 gap-4 rounded-card bg-white p-3 sm:gap-6 md:grid-cols-2 md:p-5">
        <ProductGallery images={product.images} name={product.name} />
        <div className="min-w-0">
          <h1 className="break-words text-lg font-bold md:text-xl">{product.name}</h1>
          {product.brand && <p className="mt-1 text-sm text-muted">Brand: {product.brand}</p>}
          {product.reviewCount > 0 && (
            <p className="mt-1 flex items-center gap-1 text-sm text-muted">
              <Star className="h-4 w-4 fill-brand text-brand" /> {product.rating.toFixed(1)} ({product.reviewCount} reviews)
            </p>
          )}
          <hr className="my-4" />
          <PurchasePanel product={product} />
          <hr className="my-4" />
          <DeliveryEstimate methods={methods} currency={product.currency} price={product.sellingPrice} />
        </div>
      </div>

      {product.description && (
        <section className="mt-4 rounded-card bg-white p-4" aria-label="Description">
          <h2 className="mb-2 text-base font-bold">Product details</h2>
          <p className="whitespace-pre-line text-sm leading-6">{product.description}</p>
        </section>
      )}

      {bundles.length > 0 && (
        <section className="mt-4" aria-label="Bundle deals"><h2 className="mb-2 text-base font-bold">Buy it in a bundle and save</h2><div className="grid gap-3 md:grid-cols-2">{bundles.map((b) => <BundleCard key={b.id} bundle={b} />)}</div></section>
      )}

      <section className="mt-4 rounded-card bg-white p-4" aria-label="Customer reviews">
        <h2 className="mb-2 text-base font-bold">Customer reviews{product.reviewCount > 0 && <span className="ml-2 text-sm font-normal text-muted">{product.rating.toFixed(1)} out of 5 ({product.reviewCount})</span>}</h2>
        {reviews.length === 0 ? <p className="text-sm text-muted">No reviews yet. Customers can review items after delivery.</p> : (
          <ul className="divide-y">{reviews.map((r) => (
            <li key={r.id} className="py-3 text-sm">
              <p><span className="text-brand" aria-label={`${r.rating} out of 5 stars`}>{"★".repeat(r.rating)}</span><span className="text-muted/40">{"★".repeat(5 - r.rating)}</span> {r.title && <b className="ml-1">{r.title}</b>}</p>
              <p className="mt-1 whitespace-pre-line">{r.body}</p>
              {r.images.length > 0 && <ul className="mt-2 flex gap-2">{r.images.map((im) => <li key={im.publicId} className="relative h-16 w-16 overflow-hidden rounded bg-surface"><Image src={im.url} alt="Customer photo" fill sizes="64px" className="object-cover" /></li>)}</ul>}
              <p className="mt-1 text-xs text-muted">{r.userName}{r.verifiedPurchase && " · Verified purchase"}{r.createdAt && ` · ${new Date(r.createdAt).toLocaleDateString()}`}</p>
            </li>))}</ul>
        )}
      </section>

      <ProductRail title="Related products" products={related} />
      <RecentlyViewed current={{ slug: product.slug, name: product.name, image }} />
    </Container>
  );
}
