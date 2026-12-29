import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { ProductListing } from "@/components/products/ProductListing";
import { parseListingParams } from "@/lib/validation/listing";
import { siteConfig } from "@/config/site";
import { breadcrumbJsonLd, serializeJsonLd } from "@/lib/seo/jsonld";
import { getCategoryBySlug, listProducts } from "@/services/catalog";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await getCategoryBySlug((await params).slug);
  return found ? { title: found.category.name, description: `Shop ${found.category.name} online with delivery options at checkout.`, alternates: { canonical: `/category/${found.category.slug}` }, openGraph: { title: found.category.name, images: found.category.image ? [found.category.image.url] : undefined } } : {};
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const found = await getCategoryBySlug((await params).slug);
  if (!found) notFound();
  const { category, parent, children } = found;
  const listing = parseListingParams(await searchParams);
  const result = await listProducts({
    ...listing,
    ...(category.parentId ? { subcategoryId: category.id } : { categoryId: category.id }),
  });
  const base = `/category/${category.slug}`;
  const site = siteConfig.url.replace(/\/$/, "");
  const ld = breadcrumbJsonLd([{ name: "Home", url: site }, ...(parent ? [{ name: parent.name, url: `${site}/category/${parent.slug}` }] : []), { name: category.name, url: `${site}${base}` }]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(ld) }} />
      <Container className="pt-3 text-sm text-muted">
        <nav aria-label="Breadcrumb" className="flex flex-wrap gap-1">
          <Link href="/" className="hover:text-brand">Home</Link>
          {parent && <><span>/</span><Link href={`/category/${parent.slug}`} className="hover:text-brand">{parent.name}</Link></>}
          <span>/</span><span className="text-ink">{category.name}</span>
        </nav>
        {children.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {children.map((c) => (
              <li key={c.id}><Link href={`/category/${c.slug}`} className="rounded-full bg-white px-3 py-1 text-ink hover:text-brand">{c.name}</Link></li>
            ))}
          </ul>
        )}
      </Container>
      <ProductListing title={category.name} basePath={base} params={listing} result={result} emptyMessage="Nothing in this category yet." />
    </>
  );
}
