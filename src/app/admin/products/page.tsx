import Image from "next/image";
import Link from "next/link";
import { calcMargin } from "@/lib/pricing/margin";
import { formatPrice } from "@/lib/utils/format";
import { listAdminProducts } from "@/services/admin/products";

export const metadata = { title: "Products" };
const statusStyle = { published: "bg-success/10 text-success", draft: "bg-surface text-muted", archived: "bg-surface text-muted" } as const;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const { q = "", status = "" } = await searchParams;
  const all = await listAdminProducts();
  const term = q.trim().toLowerCase();
  const items = all.filter(
    (p) => (!status || p.status === status) && (!term || `${p.name} ${p.sku}`.toLowerCase().includes(term)),
  );

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">Products</h1>
        <Link href="/admin/products/new" className="inline-flex h-10 items-center rounded-card bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">New product</Link>
      </div>

      <form className="flex flex-wrap gap-2" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or SKU" aria-label="Search products" className="h-10 w-64 rounded-card border bg-white px-3 text-sm" />
        <select name="status" defaultValue={status} aria-label="Status" className="h-10 rounded-card border bg-white px-2 text-sm">
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
          <option value="archived">Archived</option>
        </select>
        <button className="h-10 rounded-card border bg-white px-4 text-sm font-semibold">Filter</button>
      </form>

      {items.length === 0 ? (
        <div className="rounded-card bg-white p-8 text-center text-sm">
          <p className="font-semibold">{all.length === 0 ? "No products yet" : "No products match"}</p>
          <p className="mt-1 text-muted">{all.length === 0 ? "Create categories first, then add your first product." : "Try a different search or status."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-card bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs text-muted">
              <tr><th className="p-3 font-medium">Product</th><th className="p-3 font-medium">Price</th><th className="p-3 font-medium">Margin</th><th className="p-3 font-medium">Stock</th><th className="p-3 font-medium">Status</th></tr>
            </thead>
            <tbody>
              {items.map((p) => {
                const img = p.images.find((i) => i.isPrimary) ?? p.images[0];
                const m = calcMargin(p.sellingPrice, p.buyingPrice);
                const low = p.stock <= p.lowStockThreshold;
                return (
                  <tr key={p.id} className="border-b last:border-0 hover:bg-surface/60">
                    <td className="p-3">
                      <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                        <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded bg-surface">{img && <Image src={img.url} alt="" fill sizes="40px" className="object-cover" />}</span>
                        <span><span className="block font-medium">{p.name}</span><span className="text-xs text-muted">{p.sku}</span></span>
                      </Link>
                    </td>
                    <td className="p-3">{formatPrice(p.sellingPrice, p.currency)}</td>
                    <td className={`p-3 ${m.profit < 0 ? "text-danger" : ""}`}>{m.marginPct === null ? "n/a" : `${m.marginPct}%`}</td>
                    <td className={`p-3 ${low ? "font-semibold text-danger" : ""}`}>{p.stock}{low && " (low)"}</td>
                    <td className="p-3"><span className={`rounded px-2 py-0.5 text-xs font-medium ${statusStyle[p.status]}`}>{p.status}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Showing the 200 most recently updated products.</p>
    </div>
  );
}
