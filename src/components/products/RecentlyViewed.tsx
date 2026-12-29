"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

interface Snap { slug: string; name: string; image: string }
const KEY = "recently-viewed";

/** Stores a minimal snapshot (no prices, which would go stale) and lists the others. */
export function RecentlyViewed({ current }: { current: Snap }) {
  const [others, setOthers] = useState<Snap[]>([]);

  useEffect(() => {
    try {
      const list: Snap[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      const valid = Array.isArray(list) ? list.filter((s) => s && typeof s.slug === "string") : [];
      setOthers(valid.filter((s) => s.slug !== current.slug).slice(0, 8));
      localStorage.setItem(KEY, JSON.stringify([current, ...valid.filter((s) => s.slug !== current.slug)].slice(0, 12)));
    } catch {
      /* storage unavailable */
    }
  }, [current]);

  if (others.length === 0) return null;
  return (
    <section className="mt-6" aria-label="Recently viewed">
      <h2 className="mb-2 text-base font-bold">Recently viewed</h2>
      <ul className="no-scrollbar flex gap-3 overflow-x-auto">
        {others.map((s) => (
          <li key={s.slug} className="w-28 shrink-0">
            <Link href={`/products/${s.slug}`}>
              <div className="relative aspect-square overflow-hidden rounded-card bg-surface"><Image src={s.image} alt="" fill sizes="112px" className="object-cover" /></div>
              <span className="mt-1 line-clamp-2 block text-xs">{s.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
