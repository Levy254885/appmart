import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import type { ListResult } from "@/services/catalog";
import { SORTS, type ListingParams } from "@/lib/validation/listing";
import { Container } from "@/components/ui/Container";
import { ProductGrid } from "@/components/products/ProductCard";

const SORT_LABELS: Record<(typeof SORTS)[number], string> = {
  popularity: "Popularity",
  newest: "Newest",
  "price-asc": "Price: low to high",
  "price-desc": "Price: high to low",
  rating: "Highest rated",
  discount: "Biggest discount",
};

function hrefFor(base: string, params: ListingParams, page: number) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, page })) {
    if (v !== undefined && v !== "" && !(k === "page" && v === 1)) sp.set(k, String(v));
  }
  const qs = sp.toString();
  return qs ? `${base}?${qs}` : base;
}

function Filters({ params, brands, attributes }: { params: ListingParams; brands: string[]; attributes: Record<string, string[]> }) {
  const input = "h-9 w-full rounded-card border px-2 text-sm";
  return (
    <form method="get" className="space-y-4 text-sm">
      {params.q && <input type="hidden" name="q" value={params.q} />}
      <label className="block">
        <span className="font-semibold">Sort by</span>
        <select name="sort" defaultValue={params.sort} className={`${input} mt-1`}>
          {SORTS.map((s) => <option key={s} value={s}>{SORT_LABELS[s]}</option>)}
        </select>
      </label>
      <fieldset>
        <legend className="font-semibold">Price</legend>
        <div className="mt-1 flex items-center gap-2">
          <input name="min" type="number" min={0} inputMode="decimal" placeholder="Min" defaultValue={params.min} className={input} aria-label="Minimum price" />
          <span>-</span>
          <input name="max" type="number" min={0} inputMode="decimal" placeholder="Max" defaultValue={params.max} className={input} aria-label="Maximum price" />
        </div>
      </fieldset>
      <fieldset>
        <legend className="font-semibold">Rating</legend>
        {[4, 3, 2, 1].map((r) => (
          <label key={r} className="mt-1 flex items-center gap-2">
            <input type="radio" name="rating" value={r} defaultChecked={params.rating === r} /> {r} stars & up
          </label>
        ))}
        <label className="mt-1 flex items-center gap-2">
          <input type="radio" name="rating" value="" defaultChecked={!params.rating} /> Any
        </label>
      </fieldset>
      {brands.length > 0 && (
        <label className="block">
          <span className="font-semibold">Brand</span>
          <select name="brand" defaultValue={params.brand ?? ""} className={`${input} mt-1`}>
            <option value="">All brands</option>
            {brands.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </label>
      )}
      {Object.keys(attributes).length > 0 && (
        <label className="block">
          <span className="font-semibold">Options</span>
          <select name="attr" defaultValue={params.attr ?? ""} className={`${input} mt-1`}>
            <option value="">Any</option>
            {Object.entries(attributes).map(([name, values]) => <optgroup key={name} label={name}>{values.map((v) => <option key={`${name}:${v}`} value={`${name}:${v}`}>{v}</option>)}</optgroup>)}
          </select>
        </label>
      )}
      <label className="flex items-center gap-2"><input type="checkbox" name="stock" value="1" defaultChecked={params.stock === "1"} /> In stock only</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="sale" value="1" defaultChecked={params.sale === "1"} /> On sale</label>
      <button type="submit" className="h-10 w-full rounded-card bg-brand font-semibold text-white hover:bg-brand-dark">Apply</button>
    </form>
  );
}

export function ProductListing({
  title,
  basePath,
  params,
  result,
  emptyMessage,
}: {
  title: string;
  basePath: string;
  params: ListingParams;
  result: ListResult;
  emptyMessage: string;
}) {
  return (
    <Container className="py-4">
      <div className="mb-3 flex items-baseline justify-between">
        <h1 className="text-lg font-bold">{title}</h1>
        <p className="text-sm text-muted">{result.total} {result.total === 1 ? "product" : "products"}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <aside>
          <details className="rounded-card bg-white p-3 lg:hidden">
            <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold"><SlidersHorizontal className="h-4 w-4" /> Filters & sort</summary>
            <div className="mt-3"><Filters params={params} brands={result.brands} attributes={result.attributes} /></div>
          </details>
          <div className="hidden rounded-card bg-white p-3 lg:block"><Filters params={params} brands={result.brands} attributes={result.attributes} /></div>
        </aside>

        <div>
          {result.items.length === 0 ? (
            <div className="rounded-card bg-white p-8 text-center">
              <p className="font-semibold">No products found</p>
              <p className="mt-1 text-sm text-muted">{emptyMessage}</p>
            </div>
          ) : (
            <div className="rounded-card bg-white p-1"><ProductGrid products={result.items} /></div>
          )}

          {result.pages > 1 && (
            <nav aria-label="Pagination" className="mt-4 flex items-center justify-center gap-4 text-sm">
              {result.page > 1 && <Link href={hrefFor(basePath, params, result.page - 1)} className="font-semibold text-brand hover:underline" rel="prev">Previous</Link>}
              <span className="text-muted">Page {result.page} of {result.pages}</span>
              {result.page < result.pages && <Link href={hrefFor(basePath, params, result.page + 1)} className="font-semibold text-brand hover:underline" rel="next">Next</Link>}
            </nav>
          )}
        </div>
      </div>
    </Container>
  );
}
