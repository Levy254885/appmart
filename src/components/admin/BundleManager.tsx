"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AdminBundle } from "@/services/admin/bundles";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, toLocalInput, useCrud } from "@/lib/admin/use-crud";
import { formatPrice } from "@/lib/utils/format";

export interface BundleProductOption { id: string; name: string; price: number; currency: string; variations: Array<{ id: string; label: string; price?: number }> }
interface Row { productId: string; variationId: string; qty: string }
const blankRow = (): Row => ({ productId: "", variationId: "", qty: "1" });

export function BundleManager({ bundles, products }: { bundles: AdminBundle[]; products: BundleProductOption[] }) {
  const crud = useCrud("/api/admin/bundles");
  const byId = new Map(products.map((p) => [p.id, p]));
  const [editing, setEditing] = useState<AdminBundle | null>(null);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [rows, setRows] = useState<Row[]>([blankRow(), blankRow()]);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [active, setActive] = useState(true);

  const regular = rows.reduce((n, r) => { const p = byId.get(r.productId); if (!p) return n; const v = p.variations.find((x) => x.id === r.variationId); return n + (v?.price ?? p.price) * (Number(r.qty) || 0); }, 0);
  const cur = byId.get(rows.find((r) => r.productId)?.productId ?? "")?.currency ?? "USD";

  function start(b: AdminBundle | null) {
    setEditing(b); crud.setError(null);
    setName(b?.name ?? ""); setPrice(b ? String(b.price) : ""); setActive(b?.active ?? true); setStartsAt(toLocalInput(b?.startsAt)); setEndsAt(toLocalInput(b?.endsAt));
    setRows(b ? b.items.map((i) => ({ productId: i.productId, variationId: i.variationId ?? "", qty: String(i.qty) })) : [blankRow(), blankRow()]);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await crud.save(editing?.id, { name, price: Number(price), active, startsAt: fromLocalInput(startsAt), endsAt: fromLocalInput(endsAt), items: rows.filter((r) => r.productId).map((r) => ({ productId: r.productId, variationId: r.variationId || undefined, qty: Number(r.qty) })) })) start(null);
  }
  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_420px]">
      <ul className="space-y-2">
        {bundles.length === 0 && <li className="rounded-card bg-white p-8 text-center text-sm text-muted">No bundles yet.</li>}
        {bundles.map((b) => (
          <li key={b.id} className="rounded-card bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-2"><div><b>{b.name}</b> · {formatPrice(b.price, b.currency)}<span className="ml-2 text-xs text-muted">{b.active ? "live" : "off"}</span></div>
              <span className="whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(b)}>Edit</button><button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${b.name}"?`)) void crud.remove(b.id); }}>Delete</button></span></div>
            <ul className="mt-1 text-xs text-muted">{b.items.map((i, k) => <li key={k}>{i.qty} × {byId.get(i.productId)?.name ?? i.productId}{i.variationId ? ` (${byId.get(i.productId)?.variations.find((v) => v.id === i.variationId)?.label ?? i.variationId})` : ""}</li>)}</ul>
          </li>
        ))}
        <p className="text-xs text-muted">When a cart contains every item of a bundle, the set is automatically charged at the bundle price (as a discount line). Bundles are applied before coupons.</p>
      </ul>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4 text-sm">
        <h2 className="font-bold">{editing ? "Edit bundle" : "New bundle"}</h2>
        <label className="block"><span className="font-semibold">Name</span><input className={fieldClass} value={name} required maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <fieldset className="space-y-2"><legend className="font-semibold">Items (at least two)</legend>
          {rows.map((r, i) => {
            const p = byId.get(r.productId);
            return (
              <div key={i} className="grid grid-cols-[1fr_56px_24px] items-center gap-2">
                <div className="space-y-1">
                  <select aria-label="Product" className="h-9 w-full rounded border px-2" value={r.productId} onChange={(e) => setRow(i, { productId: e.target.value, variationId: "" })}><option value="">Select product…</option>{products.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                  {p && p.variations.length > 0 && <select aria-label="Option" className="h-9 w-full rounded border px-2" value={r.variationId} required onChange={(e) => setRow(i, { variationId: e.target.value })}><option value="">Choose option…</option>{p.variations.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}</select>}
                </div>
                <input aria-label="Quantity" type="number" min={1} max={20} className="h-9 rounded border px-2" value={r.qty} onChange={(e) => setRow(i, { qty: e.target.value })} />
                <button type="button" aria-label="Remove item" className="text-danger" onClick={() => setRows((rs) => (rs.length > 2 ? rs.filter((_, k) => k !== i) : rs))}><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
          <button type="button" className="inline-flex items-center gap-1 font-semibold text-brand" onClick={() => setRows((rs) => [...rs, blankRow()])}><Plus className="h-4 w-4" /> Add item</button>
        </fieldset>
        <label className="block"><span className="font-semibold">Bundle price for one set ({cur})</span><input className={fieldClass} type="number" min={0} step="0.01" value={price} required onChange={(e) => setPrice(e.target.value)} /></label>
        <p className="text-xs text-muted" aria-live="polite">Regular total: {formatPrice(regular, cur)}{Number(price) > 0 && regular > 0 && ` · customers save ${formatPrice(Math.max(0, regular - Number(price)), cur)}`}</p>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="font-semibold">Starts</span><input type="datetime-local" className={fieldClass} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Ends</span><input type="datetime-local" className={fieldClass} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
        {crud.error && <p role="alert" className="text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save" : "Create bundle"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
