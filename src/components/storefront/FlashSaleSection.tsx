import Image from "next/image";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { FlashSale } from "@/types";
import { discountPercent, formatPrice } from "@/lib/utils/format";
import { Countdown } from "./Countdown";

export function FlashSaleSection({ sale }: { sale: FlashSale }) {
  return (
    <section className="py-3" aria-label={sale.title}>
      <div className="flex items-center justify-between gap-3 bg-brand px-3 py-2 text-white">
        <h2 className="text-base font-bold sm:text-lg">{sale.title}</h2>
        <Countdown endsAt={sale.endsAt} />
        <Link href="/deals" className="flex items-center text-sm font-semibold hover:underline">
          View all <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto bg-white p-2">
        {sale.items.map(({ product: p, total, sold }) => {
          const left = Math.max(0, total - sold);
          const pct = total > 0 ? Math.min(100, Math.round((sold / total) * 100)) : 0;
          const off = discountPercent(p.sellingPrice, p.compareAtPrice);
          const img = p.images.find((i) => i.isPrimary) ?? p.images[0];
          return (
            <li key={p.id} className="w-40 shrink-0 sm:w-44">
              <Link href={`/products/${p.slug}`} className="block rounded-card p-2 hover:shadow-md">
                <div className="relative aspect-square overflow-hidden rounded-card bg-surface">
                  <Image src={img?.url ?? "/placeholder-product.svg"} alt={img?.alt || p.name} fill sizes="176px" className="object-cover" />
                  {off && <span className="absolute right-1 top-1 rounded bg-brand-light px-1 text-xs font-semibold text-brand">-{off}%</span>}
                </div>
                <h3 className="mt-2 line-clamp-2 min-h-[2.5rem] text-sm leading-5">{p.name}</h3>
                <p className="font-bold">{formatPrice(p.sellingPrice, p.currency)}</p>
                {p.compareAtPrice && <p className="text-xs text-muted line-through">{formatPrice(p.compareAtPrice, p.currency)}</p>}
                <p className="mt-1 text-xs text-muted">{left > 0 ? `${left} items left` : "Sold out"}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Sold">
                  <div className="h-full bg-brand" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
