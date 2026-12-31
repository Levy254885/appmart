import type { Product } from "@/types";
import { ProductCard } from "@/components/products/ProductCard";
import { Section } from "@/components/ui/Section";

/** Horizontal rail on mobile, hidden entirely when there is nothing to show. */
export function ProductRail({ title, href, products }: { title: string; href?: string; products: Product[] }) {
  if (products.length === 0) return null;
  return (
    <Section title={title} href={href}>
      <ul className="no-scrollbar flex gap-1 overflow-x-auto p-2">
        {products.map((p) => (
          <li key={p.id} className="w-40 shrink-0 sm:w-44">
            <ProductCard product={p} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
