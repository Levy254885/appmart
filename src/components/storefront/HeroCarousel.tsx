"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Banner } from "@/types";
import { cn } from "@/lib/utils/cn";

export function HeroCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = banners.length;

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(t);
  }, [paused, count]);

  if (count === 0) return null;
  const go = (n: number) => setIndex((n + count) % count);

  return (
    <div
      className="relative overflow-hidden rounded-card bg-surface"
      role="region"
      aria-roledescription="carousel"
      aria-label="Promotions"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${index * 100}%)` }}>
        {banners.map((b, i) => (
          <Link key={b.id} href={b.href} className="relative block w-full shrink-0" aria-label={b.title} aria-hidden={i !== index} tabIndex={i === index ? 0 : -1}>
            <div className="relative aspect-[16/9] md:hidden">
              <Image src={(b.mobile ?? b.desktop).url} alt={b.title} fill sizes="100vw" priority={i === 0} className="object-cover" />
            </div>
            <div className="relative hidden aspect-[3/1] md:block">
              <Image src={b.desktop.url} alt={b.title} fill sizes="(min-width:1200px) 1200px, 100vw" priority={i === 0} className="object-cover" />
            </div>
          </Link>
        ))}
      </div>

      {count > 1 && (
        <>
          <button type="button" onClick={() => go(index - 1)} aria-label="Previous banner" className="absolute left-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-1.5 shadow md:block">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => go(index + 1)} aria-label="Next banner" className="absolute right-2 top-1/2 hidden -translate-y-1/2 rounded-full bg-white/90 p-1.5 shadow md:block">
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {banners.map((b, i) => (
              <button key={b.id} type="button" onClick={() => setIndex(i)} aria-label={`Show banner ${i + 1}`} aria-current={i === index} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-brand" : "w-1.5 bg-white/80")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
