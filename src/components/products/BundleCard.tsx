import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/lib/utils/format";
import { AddBundle } from "@/components/products/AddBundle";
import type { BundleDisplay } from "@/services/bundles";

export function BundleCard({ bundle: b }: { bundle: BundleDisplay }) {
  return (
    <article className="rounded-card bg-white p-4">
      <h3 className="font-bold">{b.name}</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {b.items.map((i, k) => (
          <li key={k} className="w-24 text-center text-xs">
            <Link href={`/products/${i.slug}`}><span className="relative mx-auto block h-20 w-20 overflow-hidden rounded bg-surface"><Image src={i.image ?? "/placeholder-product.svg"} alt="" fill sizes="80px" className="object-cover" /></span>
              <span className="mt-1 line-clamp-2 block">{i.qty > 1 ? `${i.qty} × ` : ""}{i.name}</span></Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm"><b className="text-base">{formatPrice(b.price, b.currency)}</b> <span className="text-muted line-through">{formatPrice(b.regularPrice, b.currency)}</span> <span className="rounded bg-brand-light px-1.5 font-semibold text-brand">Save {formatPrice(b.regularPrice - b.price, b.currency)}</span></p>
      <div className="mt-3"><AddBundle bundle={b} /></div>
    </article>
  );
}
