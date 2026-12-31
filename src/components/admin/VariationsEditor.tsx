"use client";
import { Plus, Trash2 } from "lucide-react";

export interface VariationRow {
  id: string;
  sku: string;
  price: string;
  stock: string;
  attrs: Record<string, string>;
}

export const parseAttributeNames = (text: string) =>
  Array.from(new Set(text.split(",").map((s) => s.trim()).filter(Boolean))).slice(0, 4);

const cell = "h-9 w-full rounded border px-2 text-sm";

export function VariationsEditor({
  attributeText,
  onAttributeText,
  rows,
  onRows,
}: {
  attributeText: string;
  onAttributeText: (v: string) => void;
  rows: VariationRow[];
  onRows: (r: VariationRow[]) => void;
}) {
  const names = parseAttributeNames(attributeText);
  const update = (id: string, patch: Partial<VariationRow>) => onRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const add = () => onRows([...rows, { id: crypto.randomUUID().slice(0, 8), sku: "", price: "", stock: "0", attrs: {} }]);

  return (
    <div className="space-y-3">
      <label className="block text-sm">
        <span className="font-semibold">Attributes</span>
        <input value={attributeText} onChange={(e) => onAttributeText(e.target.value)} placeholder="e.g. Size, Colour (comma separated, up to 4)" className={`${cell} mt-1`} />
      </label>

      {names.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="text-xs text-muted">
              <tr>
                {names.map((n) => <th key={n} className="pb-1 pr-2 font-medium">{n}</th>)}
                <th className="pb-1 pr-2 font-medium">SKU</th>
                <th className="pb-1 pr-2 font-medium">Price (optional)</th>
                <th className="pb-1 pr-2 font-medium">Stock</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  {names.map((n) => (
                    <td key={n} className="pr-2 pb-2"><input aria-label={`${n} for ${r.sku || "variation"}`} value={r.attrs[n] ?? ""} onChange={(e) => update(r.id, { attrs: { ...r.attrs, [n]: e.target.value } })} className={cell} /></td>
                  ))}
                  <td className="pr-2 pb-2"><input aria-label="Variation SKU" value={r.sku} onChange={(e) => update(r.id, { sku: e.target.value })} className={cell} /></td>
                  <td className="pr-2 pb-2"><input aria-label="Variation price" type="number" min={0} step="0.01" value={r.price} onChange={(e) => update(r.id, { price: e.target.value })} className={cell} /></td>
                  <td className="pr-2 pb-2"><input aria-label="Variation stock" type="number" min={0} step={1} value={r.stock} onChange={(e) => update(r.id, { stock: e.target.value })} className={cell} /></td>
                  <td className="pb-2"><button type="button" aria-label="Remove variation" onClick={() => onRows(rows.filter((x) => x.id !== r.id))} className="p-1 text-danger"><Trash2 className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button type="button" onClick={add} className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-brand"><Plus className="h-4 w-4" /> Add variation</button>
        </div>
      )}
      <p className="text-xs text-muted">With variations, total stock is the sum of variation stock. A variation price replaces the selling price for that option.</p>
    </div>
  );
}
