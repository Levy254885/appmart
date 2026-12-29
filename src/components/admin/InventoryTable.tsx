"use client";
import { useState } from "react";
import type { StockRow } from "@/types/admin";
import { useCrud } from "@/lib/admin/use-crud";

const reasons = [["recount", "Recount"], ["received", "Stock received"], ["damaged", "Damaged / lost"], ["correction", "Correction"], ["other", "Other"]] as const;

function Row({ row }: { row: StockRow }) {
  const crud = useCrud("/api/admin/inventory");
  const [value, setValue] = useState(String(row.stock));
  const [reason, setReason] = useState<(typeof reasons)[number][0]>("recount");
  const [saved, setSaved] = useState(false);
  const low = row.stock <= row.threshold;

  async function save() {
    setSaved(false);
    if (await crud.save(undefined, { productId: row.productId, variationId: row.variationId, newStock: Number(value), reason })) setSaved(true);
  }
  return (
    <tr className="border-b last:border-0">
      <td className="p-3">{row.label}<span className="block text-xs text-muted">{row.sku}</span></td>
      <td className={`p-3 ${row.stock === 0 ? "font-semibold text-danger" : low ? "font-semibold text-brand" : ""}`}>{row.stock}{row.stock === 0 ? " (out)" : low ? " (low)" : ""}</td>
      <td className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <input aria-label={`New stock for ${row.label}`} type="number" min={0} step={1} value={value} onChange={(e) => { setValue(e.target.value); setSaved(false); }} className="h-9 w-24 rounded border px-2" />
          <select aria-label="Reason" value={reason} onChange={(e) => setReason(e.target.value as typeof reason)} className="h-9 rounded border px-2">{reasons.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <button type="button" disabled={crud.busy || value === String(row.stock) || value === ""} onClick={save} className="h-9 rounded bg-brand px-3 font-semibold text-white disabled:opacity-40">Update</button>
          {saved && <span role="status" className="text-xs text-success">Saved</span>}
        </div>
        {crud.error && <p role="alert" className="mt-1 text-xs text-danger">{crud.error}</p>}
      </td>
    </tr>
  );
}

export function InventoryTable({ rows }: { rows: StockRow[] }) {
  return (
    <div className="overflow-x-auto rounded-card bg-white">
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Item</th><th className="p-3 font-medium">In stock</th><th className="p-3 font-medium">Set stock to</th></tr></thead>
        <tbody>{rows.map((r) => <Row key={`${r.productId}:${r.variationId ?? ""}`} row={r} />)}</tbody>
      </table>
    </div>
  );
}
