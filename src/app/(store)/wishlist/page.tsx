import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { ProductGrid } from "@/components/products/ProductCard";
import { requireUser } from "@/lib/auth/server";
import { getProductsByIds } from "@/services/catalog";
import { getWishlistIds } from "@/services/wishlist";

export const metadata: Metadata = { title: "Wishlist", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function WishlistPage() {
  const session = await requireUser("/wishlist");
  const products = await getProductsByIds(await getWishlistIds(session.uid));
  return (
    <Container className="py-4">
      <h1 className="mb-3 text-lg font-bold">Wishlist</h1>
      {products.length === 0 ? (
        <div className="rounded-card bg-white p-8 text-center">
          <p className="font-semibold">Nothing saved yet</p>
          <p className="mt-1 text-sm text-muted">Tap the heart on any product to save it here.</p>
        </div>
      ) : (
        <div className="rounded-card bg-white p-1"><ProductGrid products={products} /></div>
      )}
    </Container>
  );
}
