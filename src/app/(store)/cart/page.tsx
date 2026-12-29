import type { Metadata } from "next";
import { CartView } from "@/components/cart/CartView";
import { Container } from "@/components/ui/Container";

export const metadata: Metadata = { title: "Cart", robots: { index: false } };

export default function CartPage() {
  return (
    <Container className="py-4">
      <h1 className="mb-3 text-lg font-bold">Shopping cart</h1>
      <CartView />
    </Container>
  );
}
