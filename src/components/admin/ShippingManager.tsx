"use client";
import { useState } from "react";
import type { ShippingMethod } from "@/lib/shipping/select";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

const blank = { name: "Standard delivery", country: "", regions: "", fee: "0", currency: "", minDays: "3", maxDays: "7", freeOver: "", active: true };

function TextField({ label, value, onChange, ...p }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block text-sm"><span className="font-semibold">{label}</span><input {...p} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} /></label>
  );
}

export function ShippingManager({ methods }: { methods: ShippingMethod[] }) {
  const crud = useCrud("/api/admin/shipping");
  const [editing, setEditing] = useState<ShippingMethod | null>(null);
  const [f, setF] = useState(blank);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((s) => ({ ...s, [k]: v }));

  function start(m: ShippingMethod | null) {
    setEditing(m); crud.setError(null);
    setF(m ? { name: m.name, country: m.country, regions: (m.regions ?? []).join(", "), fee: String(m.fee), currency: m.currency, minDays: String(m.minDays), maxDays: String(m.maxDays), freeOver: m.freeOver !== undefined ? String(m.freeOver) : "", active: m.active } : blank);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await crud.save(editing?.id, { name: f.name, country: f.country, regions: f.regions.split(",").map((r) => r.trim()).filter(Boolean), fee: Number(f.fee || 0), currency: f.currency, minDays: Number(f.minDays), maxDays: Number(f.maxDays), freeOver: f.freeOver || undefined, active: f.active });
    if (ok) start(null);
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="overflow-x-auto rounded-card bg-white">
        {methods.length === 0 ? <p className="p-8 text-center text-sm text-muted">No delivery methods yet. Customers can only check out to countries you add here.</p> : (
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Country</th><th className="p-3 font-medium">Method</th><th className="p-3 font-medium">Fee</th><th className="p-3 font-medium">Days</th><th className="p-3 font-medium">Status</th><th /></tr></thead>
            <tbody>{methods.map((m) => (
              <tr key={m.id} className="border-b last:border-0"><td className="p-3 font-medium">{m.country}{m.regions?.length ? <span className="block text-xs font-normal text-muted">{m.regions.join(", ")}</span> : null}</td><td className="p-3">{m.name}</td>
                <td className="p-3">{m.fee} {m.currency}{m.freeOver !== undefined && <span className="block text-xs text-muted">free over {m.freeOver}</span>}</td><td className="p-3">{m.minDays}-{m.maxDays}</td><td className="p-3">{m.active ? "On" : "Off"}</td>
                <td className="p-3 text-right whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(m)}>Edit</button><button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete ${m.name} (${m.country})?`)) void crud.remove(m.id); }}>Delete</button></td></tr>
            ))}</tbody>
          </table>
        )}
      </div>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? "Edit method" : "New delivery method"}</h2>
        <TextField label="Name" value={f.name} onChange={(v) => set("name", v)} required maxLength={80} />
        <TextField label="Country code" value={f.country} onChange={(v) => set("country", v)} required maxLength={2} placeholder="e.g. KE" />
        <TextField label="Regions (optional, comma separated)" value={f.regions} onChange={(v) => set("regions", v)} placeholder="Leave empty for the whole country" />
        <div className="grid grid-cols-2 gap-3"><TextField label="Fee" value={f.fee} onChange={(v) => set("fee", v)} type="number" min={0} step="0.01" required /><TextField label="Currency" value={f.currency} onChange={(v) => set("currency", v)} required maxLength={3} placeholder="e.g. KES" /></div>
        <div className="grid grid-cols-2 gap-3"><TextField label="Min days" value={f.minDays} onChange={(v) => set("minDays", v)} type="number" min={0} required /><TextField label="Max days" value={f.maxDays} onChange={(v) => set("maxDays", v)} type="number" min={0} required /></div>
        <TextField label="Free shipping over (optional)" value={f.freeOver} onChange={(v) => set("freeOver", v)} type="number" min={0} step="0.01" />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Available to customers</label>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Add method"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
