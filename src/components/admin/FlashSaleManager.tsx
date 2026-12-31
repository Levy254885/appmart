"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { AdminFlashSale } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, toLocalInput, useCrud } from "@/lib/admin/use-crud";
import { formatPrice } from "@/lib/utils/format";

export interface ProductOption { id: string; name: string; price: number; currency: string }
interface Row { productId: string; salePrice: string; quantity: string }
const blankRow = (): Row => ({ productId: "", salePrice: "", quantity: "10" });

export function FlashSaleManager({ sales, products }: { sales: AdminFlashSale[]; products: ProductOption[] }) {
  const crud = useCrud("/api/admin/flash-sales");
  const [editing, setEditing] = useState<AdminFlashSale | null>(null);
  const [title, setTitle] = useState("Flash sales");
  const [endsAt, setEndsAt] = useState("");
  const [active, setActive] = useState(true);
  const [rows, setRows] = useState<Row[]>([blankRow()]);
  const byId = new Map(products.map((p) => [p.id, p]));

  function start(s: AdminFlashSale | null) {
    setEditing(s);
    crud.setError(null);
    setTitle(s?.title ?? "Flash sales");
    setEndsAt(toLocalInput(s?.endsAt));
    setActive(s?.active ?? true);
    setRows(s ? s.items.map((i) => ({ productId: i.productId, salePrice: String(i.salePrice), quantity: String(i.quantity) })) : [blankRow()]);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await crud.save(editing?.id, { title, active, endsAt: fromLocalInput(endsAt), items: rows.filter((r) => r.productId).map((r) => ({ productId: r.productId, salePrice: Number(r.salePrice), quantity: Number(r.quantity) })) });
    if (ok) start(null);
  }
  const setRow = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_440px]">
      <ul className="space-y-3">
        {sales.length === 0 && <li className="rounded-card bg-white p-8 text-center text-sm text-muted">No flash sales yet.</li>}
        {sales.map((s) => {
          const ended = new Date(s.endsAt).getTime() < Date.now();
          return (
            <li key={s.id} className="rounded-card bg-white p-3 text-sm">
              <div className="flex items-start justify-between">
                <div><p className="font-semibold">{s.title}</p>
                  <p className="text-xs text-muted">{s.items.length} products · ends {new Date(s.endsAt).toLocaleString()} · {ended ? "ended" : s.active ? "live" : "paused"}</p></div>
                <div className="whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(s)}>Edit</button>
                  <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${s.title}"?`)) void crud.remove(s.id); }}>Delete</button></div>
              </div>
              <ul className="mt-2 space-y-0.5 text-xs">
                {s.items.map((i) => { const p = byId.get(i.productId); return <li key={i.productId}>{p?.name ?? i.productId} · {p ? formatPrice(i.salePrice, p.currency) : i.salePrice} · {i.sold}/{i.quantity} sold</li>; })}
              </ul>
            </li>
          );
        })}
      </ul>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? "Edit flash sale" : "New flash sale"}</h2>
        <label className="block text-sm"><span className="font-semibold">Title</span><input className={fieldClass} value={title} required maxLength={80} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="block text-sm"><span className="font-semibold">Ends at (your local time)</span><input type="datetime-local" className={fieldClass} value={endsAt} required onChange={(e) => setEndsAt(e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
        <fieldset className="space-y-2"><legend className="text-sm font-semibold">Products</legend>
          {rows.map((r, i) => {
            const p = byId.get(r.productId);
            return (
              <div key={i} className="grid grid-cols-[1fr_84px_64px_28px] items-center gap-2">
                <select aria-label="Product" className="h-9 rounded border px-2 text-sm" value={r.productId} onChange={(e) => setRow(i, { productId: e.target.value })}>
                  <option value="">Select product…</option>
                  {products.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
                <input aria-label="Sale price" type="number" min={0} step="0.01" placeholder={p ? `< ${p.price}` : "Price"} className="h-9 rounded border px-2 text-sm" value={r.salePrice} onChange={(e) => setRow(i, { salePrice: e.target.value })} />
                <input aria-label="Quantity" type="number" min={1} className="h-9 rounded border px-2 text-sm" value={r.quantity} onChange={(e) => setRow(i, { quantity: e.target.value })} />
                <button type="button" aria-label="Remove product" onClick={() => setRows((rs) => (rs.length > 1 ? rs.filter((_, idx) => idx !== i) : rs))} className="text-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            );
          })}
          <button type="button" onClick={() => setRows((rs) => [...rs, blankRow()])} className="inline-flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Add product</button>
          <p className="text-xs text-muted">Columns: product, sale price (must be below current price), quantity available.</p>
        </fieldset>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Create flash sale"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
