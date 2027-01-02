"use client";
import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/types";
import { cn } from "@/lib/utils/cn";

export function ProductGallery({ images, name }: { images: ProductImage[]; name: string }) {
  const list = images.length ? images : [{ url: "/placeholder-product.svg", publicId: "", alt: name, isPrimary: true, order: 0 }];
  const start = Math.max(0, list.findIndex((i) => i.isPrimary));
  const [active, setActive] = useState(start);
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const current = list[active] ?? list[0]!;

  return (
    <div className="min-w-0">
      <div
        className="relative aspect-square w-full overflow-hidden rounded-card bg-surface md:cursor-zoom-in"
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }}
        onMouseLeave={() => setZoom(null)}
      >
        <Image
          src={current.url}
          alt={current.alt || name}
          fill
          priority
          sizes="(min-width:1024px) 480px, (min-width:768px) 50vw, calc(100vw - 2rem)"
          className="object-contain p-2 transition-transform duration-150 md:[transform:var(--z)]"
          style={zoom ? ({ "--z": "scale(2)", transformOrigin: `${zoom.x}% ${zoom.y}%` } as React.CSSProperties) : undefined}
        />
      </div>
      {list.length > 1 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {list.map((img, i) => (
            <li key={img.publicId || i} className="w-[clamp(2.75rem,16vw,4rem)]">
              <button type="button" onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-current={i === active} className={cn("relative block aspect-square w-full overflow-hidden rounded-card border-2", i === active ? "border-brand" : "border-transparent")}>
                <Image src={img.url} alt="" fill sizes="64px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
