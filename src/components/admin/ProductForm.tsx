"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { AdminCategory, AdminProduct } from "@/types/admin";
import type { ProductImage } from "@/types";
import { calcMargin } from "@/lib/pricing/margin";
import { slugify } from "@/lib/utils/slug";
import { formatPrice } from "@/lib/utils/format";
import { Button } from "@/components/ui/Button";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { VariationsEditor, parseAttributeNames, type VariationRow } from "@/components/admin/VariationsEditor";

const input = "mt-1 h-10 w-full rounded-card border px-3 text-sm outline-none focus:ring-2 focus:ring-brand";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-card bg-white p-4">
      <h2 className="mb-3 text-sm font-bold">{title}</h2>
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function L({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      {children}
      {hint && <span className="mt-0.5 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function ProductForm({
  product,
  categories,
  suppliers,
}: {
  product?: AdminProduct;
  categories: AdminCategory[];
  suppliers: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const editing = Boolean(product);
  const slugTouched = useRef(editing);
  const savedIds = useMemo(() => new Set((product?.images ?? []).map((i) => i.publicId)), [product]);

  const [f, setF] = useState({
    name: product?.name ?? "",
    slug: product?.slug ?? "",
    shortDescription: product?.shortDescription ?? "",
    description: product?.description ?? "",
    categoryId: product?.categoryId ?? "",
    subcategoryId: product?.subcategoryId ?? "",
    sku: product?.sku ?? "",
    brand: product?.brand ?? "",
    buyingPrice: String(product?.buyingPrice ?? ""),
    sellingPrice: String(product?.sellingPrice ?? ""),
    compareAtPrice: product?.compareAtPrice !== undefined ? String(product.compareAtPrice) : "",
    currency: product?.currency ?? "USD",
    stock: String(product?.stock ?? 0),
    lowStockThreshold: String(product?.lowStockThreshold ?? 5),
    supplierId: product?.supplierId ?? "",
    featured: product?.featured ?? false,
    bestSeller: product?.bestSeller ?? false,
    status: product?.status ?? "published",
    seoTitle: product?.seoTitle ?? "",
    seoDescription: product?.seoDescription ?? "",
  });
  const [images, setImages] = useState<ProductImage[]>(product?.images ?? []);
  const [attrText, setAttrText] = useState(
    Array.from(new Set((product?.variations ?? []).flatMap((v) => Object.keys(v.attributes)))).join(", "),
  );
  const [rows, setRows] = useState<VariationRow[]>(
    (product?.variations ?? []).map((v) => ({ id: v.id, sku: v.sku, price: v.price !== undefined ? String(v.price) : "", stock: String(v.stock), attrs: v.attributes })),
  );
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const topLevel = categories.filter((c) => !c.parentId);
  const subs = categories.filter((c) => c.parentId === f.categoryId);
  const hasVariations = rows.length > 0;
  const margin = calcMargin(Number(f.sellingPrice) || 0, Number(f.buyingPrice) || 0);
  const names = parseAttributeNames(attrText);
  const totalVariantStock = rows.reduce((n, r) => n + (Number(r.stock) || 0), 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErrors([]);
    setBusy(true);
    const num = (s: string) => (s.trim() === "" ? undefined : Number(s));
    const payload = {
      name: f.name, slug: f.slug, shortDescription: f.shortDescription, description: f.description,
      categoryId: f.categoryId, subcategoryId: f.subcategoryId || undefined, sku: f.sku, brand: f.brand || undefined,
      buyingPrice: Number(f.buyingPrice || 0), sellingPrice: Number(f.sellingPrice || 0), compareAtPrice: num(f.compareAtPrice),
      currency: f.currency, stock: Number(f.stock || 0), lowStockThreshold: Number(f.lowStockThreshold || 0),
      supplierId: f.supplierId || undefined, featured: f.featured, bestSeller: f.bestSeller, status: f.status,
      seoTitle: f.seoTitle || undefined, seoDescription: f.seoDescription || undefined,
      images,
      variations: rows.map((r) => ({
        id: r.id, sku: r.sku, stock: Number(r.stock || 0), price: num(r.price),
        attributes: Object.fromEntries(names.map((n) => [n, (r.attrs[n] ?? "").trim()]).filter(([, v]) => v)),
      })),
    };
    const res = await fetch(editing ? `/api/admin/products/${product!.id}` : "/api/admin/products", {
      method: editing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).catch(() => null);
    setBusy(false);
    if (!res) return setErrors(["Network error. Nothing was saved."]);
    if (res.ok) {
      router.push("/admin/products");
      router.refresh();
      return;
    }
    const data = (await res.json().catch(() => ({}))) as { error?: string; issues?: Array<{ path: string; message: string }> };
    setErrors(data.issues?.length ? data.issues.map((i) => `${i.path || "form"}: ${i.message}`) : [data.error ?? "Could not save the product."]);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function remove() {
    setBusy(true);
    const res = await fetch(`/api/admin/products/${product!.id}`, { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      router.push("/admin/products");
      router.refresh();
    } else setErrors(["Could not delete the product."]);
  }

  return (
    <form onSubmit={submit} className="max-w-4xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold">{editing ? "Edit product" : "New product"}</h1>
        <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Create product"}</Button>
      </div>
      <p className="text-sm text-muted">Status: <b>{f.status === "published" ? "will be visible in the store" : "hidden from the store until you publish it"}</b>. A published product needs at least one image.</p>

      {errors.length > 0 && (
        <ul role="alert" className="rounded-card border border-danger bg-white p-3 text-sm text-danger">
          {errors.slice(0, 8).map((m) => <li key={m}>{m}</li>)}
        </ul>
      )}

      <Card title="Basics">
        <L label="Product name">
          <input className={input} value={f.name} maxLength={200} required onChange={(e) => { set("name", e.target.value); if (!slugTouched.current) set("slug", slugify(e.target.value)); }} />
        </L>
        <L label="Slug" hint="Used in the product URL.">
          <input className={input} value={f.slug} required onChange={(e) => { slugTouched.current = true; set("slug", e.target.value); }} />
        </L>
        <L label="Short description"><input className={input} value={f.shortDescription} maxLength={300} onChange={(e) => set("shortDescription", e.target.value)} /></L>
        <L label="Full description"><textarea className={`${input} h-32 py-2`} value={f.description} maxLength={10000} onChange={(e) => set("description", e.target.value)} /></L>
      </Card>

      <Card title="Images">
        <ImageUploader images={images} onChange={setImages} folder="products" savedPublicIds={savedIds} />
      </Card>

      <Card title="Pricing">
        <div className="grid gap-3 sm:grid-cols-4">
          <L label="Buying price"><input className={input} type="number" min={0} step="0.01" value={f.buyingPrice} required onChange={(e) => set("buyingPrice", e.target.value)} /></L>
          <L label="Selling price"><input className={input} type="number" min={0} step="0.01" value={f.sellingPrice} required onChange={(e) => set("sellingPrice", e.target.value)} /></L>
          <L label="Compare-at price" hint="Original price shown struck through."><input className={input} type="number" min={0} step="0.01" value={f.compareAtPrice} onChange={(e) => set("compareAtPrice", e.target.value)} /></L>
          <L label="Currency"><input className={input} value={f.currency} maxLength={3} required onChange={(e) => set("currency", e.target.value.toUpperCase())} /></L>
        </div>
        <p className="text-sm" aria-live="polite">
          Gross profit: <strong className={margin.profit < 0 ? "text-danger" : "text-success"}>{formatPrice(margin.profit, f.currency.length === 3 ? f.currency : "USD")}</strong>
          {" · "}Margin: <strong className={margin.profit < 0 ? "text-danger" : ""}>{margin.marginPct === null ? "n/a" : `${margin.marginPct}%`}</strong>
        </p>
      </Card>

      <Card title="Inventory and organisation">
        <div className="grid gap-3 sm:grid-cols-3">
          <L label="SKU"><input className={input} value={f.sku} required maxLength={64} onChange={(e) => set("sku", e.target.value)} /></L>
          <L label="Stock quantity" hint={hasVariations ? `Derived from variations (${totalVariantStock})` : undefined}>
            <input className={input} type="number" min={0} step={1} value={hasVariations ? String(totalVariantStock) : f.stock} disabled={hasVariations} onChange={(e) => set("stock", e.target.value)} />
          </L>
          <L label="Low-stock threshold"><input className={input} type="number" min={0} step={1} value={f.lowStockThreshold} onChange={(e) => set("lowStockThreshold", e.target.value)} /></L>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <L label="Category">
            <select className={input} value={f.categoryId} required onChange={(e) => setF((s) => ({ ...s, categoryId: e.target.value, subcategoryId: "" }))}>
              <option value="">Select…</option>
              {topLevel.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </L>
          <L label="Subcategory">
            <select className={input} value={f.subcategoryId} disabled={subs.length === 0} onChange={(e) => set("subcategoryId", e.target.value)}>
              <option value="">None</option>
              {subs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </L>
          <L label="Brand"><input className={input} value={f.brand} maxLength={80} onChange={(e) => set("brand", e.target.value)} /></L>
        </div>
        <L label="Supplier" hint={suppliers.length === 0 ? "No suppliers yet. The supplier module is built in the next step." : undefined}>
          <select className={input} value={f.supplierId} disabled={suppliers.length === 0} onChange={(e) => set("supplierId", e.target.value)}>
            <option value="">None</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </L>
      </Card>

      <Card title="Variations">
        <VariationsEditor attributeText={attrText} onAttributeText={setAttrText} rows={rows} onRows={setRows} />
      </Card>

      <Card title="Visibility and SEO">
        <div className="grid gap-3 sm:grid-cols-3">
          <L label="Status">
            <select className={input} value={f.status} onChange={(e) => set("status", e.target.value as typeof f.status)}>
              <option value="published">Published (visible in the store)</option>
              <option value="draft">Draft (hidden from the store)</option>
              <option value="archived">Archived (hidden)</option>
            </select>
          </L>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={f.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured (trending)</label>
          <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" checked={f.bestSeller} onChange={(e) => set("bestSeller", e.target.checked)} /> Best seller</label>
        </div>
        <L label="SEO title" hint={`${f.seoTitle.length}/70`}><input className={input} value={f.seoTitle} maxLength={70} onChange={(e) => set("seoTitle", e.target.value)} /></L>
        <L label="SEO description" hint={`${f.seoDescription.length}/170`}><textarea className={`${input} h-20 py-2`} value={f.seoDescription} maxLength={170} onChange={(e) => set("seoDescription", e.target.value)} /></L>
      </Card>

      <div className="flex items-center justify-between">
        <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Create product"}</Button>
        {editing && (confirmDelete ? (
          <span className="flex items-center gap-2 text-sm">
            Delete permanently, including its images?
            <Button type="button" variant="outline" className="border-danger text-danger" disabled={busy} onClick={remove}>Yes, delete</Button>
            <Button type="button" variant="ghost" onClick={() => setConfirmDelete(false)}>Cancel</Button>
          </span>
        ) : (
          <Button type="button" variant="ghost" className="text-danger" onClick={() => setConfirmDelete(true)}>Delete product</Button>
        ))}
      </div>
    </form>
  );
}
