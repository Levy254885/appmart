import Link from "next/link";
import { Container } from "@/components/ui/Container";

export interface NavCategory {
  name: string;
  slug: string;
}

// Desktop: horizontal strip. Mobile: scrollable chips. Source becomes Firestore in Phase 3.
export function CategoryNav({ categories }: { categories: readonly NavCategory[] }) {
  return (
    <nav aria-label="Categories" className="border-b bg-white">
      <Container>
        <ul className="no-scrollbar flex gap-1 overflow-x-auto py-2 text-sm">
          {categories.map((c) => (
            <li key={c.slug} className="shrink-0">
              <Link
                href={`/category/${c.slug}`}
                className="block rounded-full px-3 py-1.5 hover:bg-brand-light hover:text-brand"
              >
                {c.name}
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </nav>
  );
}
