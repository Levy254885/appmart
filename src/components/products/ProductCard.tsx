import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import type { Product } from "@/types";
import { discountPercent, formatPrice } from "@/lib/utils/format";
import { Skeleton } from "@/components/ui/Skeleton";
import { QuickAdd } from "@/components/products/QuickAdd";
import { WishlistButton } from "@/components/products/WishlistButton";

export function ProductCard({ product }: { product: Product }) {
  const image = product.images.find((i) => i.isPrimary) ?? product.images[0];
  const off = discountPercent(product.sellingPrice, product.compareAtPrice);
  const soldOut = product.stock <= 0;
  const low = !soldOut && product.stock <= product.lowStockThreshold;

  return (
    <article className="group relative flex flex-col rounded-card bg-white p-2 hover:shadow-md">
      <Link href={`/products/${product.slug}`} className="block">
        <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
          <Image
            src={image?.url ?? "/placeholder-product.svg"}
            alt={image?.alt || product.name}
            fill
            sizes="(min-width:1024px) 16vw, (min-width:640px) 25vw, 50vw"
            className="object-cover"
          />
        </div>
        <h3 className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm leading-5">{product.name}</h3>
        <p className="mt-1 text-base font-bold">{formatPrice(product.sellingPrice, product.currency)}</p>
        {product.compareAtPrice && off && (
          <p className="flex items-center gap-2 text-xs">
            <span className="text-muted line-through">
              {formatPrice(product.compareAtPrice, product.currency)}
            </span>
            <span className="rounded bg-brand-light px-1 font-semibold text-brand">-{off}%</span>
          </p>
        )}
        {product.reviewCount > 0 && (
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <Star className="h-3.5 w-3.5 fill-brand text-brand" />
            {product.rating.toFixed(1)} ({product.reviewCount})
          </p>
        )}
        {(soldOut || low) && (
          <p className={`mt-1 text-xs font-medium ${soldOut ? "text-danger" : "text-brand"}`}>
            {soldOut ? "Out of stock" : `${product.stock} left`}
          </p>
        )}
      </Link>
      <WishlistButton productId={product.id} className="absolute right-3 top-3 p-1.5" />
      <QuickAdd productId={product.id} slug={product.slug} hasVariations={(product.variations?.length ?? 0) > 0} soldOut={soldOut} name={product.name} price={product.sellingPrice} currency={product.currency} />
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div className="p-2">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="mt-2 h-4 w-full" />
      <Skeleton className="mt-1 h-4 w-2/3" />
      <Skeleton className="mt-2 h-5 w-1/2" />
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}
