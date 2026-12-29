import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export function Section({
  title,
  href,
  children,
}: {
  title: string;
  href?: string;
  children: ReactNode;
}) {
  return (
    <section className="py-3">
      <div className="flex items-center justify-between bg-brand px-3 py-2 text-white">
        <h2 className="text-base font-bold sm:text-lg">{title}</h2>
        {href && (
          <Link href={href} className="flex items-center text-sm font-semibold hover:underline">
            See all <ChevronRight className="h-4 w-4" />
          </Link>
        )}
      </div>
      <div className="bg-white">{children}</div>
    </section>
  );
}
