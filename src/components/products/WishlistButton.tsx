"use client";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "@/contexts/WishlistContext";
import { cn } from "@/lib/utils/cn";

export function WishlistButton({ productId, className }: { productId: string; className?: string }) {
  const { has, toggle } = useWishlist();
  const router = useRouter();
  const pathname = usePathname();
  const [busy, setBusy] = useState(false);
  const active = has(productId);

  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={active}
      aria-label={active ? "Remove from wishlist" : "Add to wishlist"}
      onClick={async () => {
        setBusy(true);
        const r = await toggle(productId);
        setBusy(false);
        if (r === "login") router.push(`/account/login?next=${encodeURIComponent(pathname)}`);
      }}
      className={cn("flex items-center justify-center rounded-full bg-white/90 text-muted hover:text-brand disabled:opacity-60", className)}
    >
      <Heart className={cn("h-4 w-4", active && "fill-brand text-brand")} />
    </button>
  );
}
