"use client";
import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

export function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" className="relative flex items-center gap-1.5 text-sm font-medium hover:text-brand" aria-label={`Cart, ${count} items`}>
      <ShoppingCart className="h-6 w-6" />
      <span className="hidden lg:inline">Cart</span>
      {count > 0 && <span className="absolute -right-2 -top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{count}</span>}
    </Link>
  );
}
