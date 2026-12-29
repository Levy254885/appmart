import Image from "next/image";
import Link from "next/link";
import type { Category } from "@/types";

export function PopularCategories({ categories }: { categories: Category[] }) {
  const top = categories.filter((c) => !c.parentId).slice(0, 12);
  if (top.length === 0) return null;
  return (
    <section className="py-3" aria-label="Popular categories">
      <ul className="no-scrollbar flex gap-3 overflow-x-auto bg-white p-3">
        {top.map((c) => (
          <li key={c.id} className="w-20 shrink-0 text-center">
            <Link href={`/category/${c.slug}`} className="block">
              <div className="relative mx-auto h-16 w-16 overflow-hidden rounded-full bg-surface">
                {c.image && <Image src={c.image.url} alt="" fill sizes="64px" className="object-cover" />}
              </div>
              <span className="mt-1 line-clamp-2 block text-xs">{c.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
