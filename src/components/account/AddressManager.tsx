"use client";
import { useState } from "react";
import type { AddressView } from "@/services/addresses";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

const blank = { label: "", name: "", phone: "", country: "", region: "", city: "", line1: "", line2: "", postalCode: "", isDefault: false };

function TextField({ label, value, onChange, ...p }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return <label className="block text-sm"><span className="font-semibold">{label}</span><input {...p} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} /></label>;
}

export function AddressManager({ addresses }: { addresses: AddressView[] }) {
  const crud = useCrud("/api/account/addresses");
  const [editing, setEditing] = useState<AddressView | null>(null);
  const [f, setF] = useState(blank);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((s) => ({ ...s, [k]: v }));

  function start(a: AddressView | null) {
    setEditing(a); crud.setError(null);
    setF(a ? { label: a.label ?? "", name: a.name, phone: a.phone, country: a.country, region: a.region ?? "", city: a.city, line1: a.line1, line2: a.line2 ?? "", postalCode: a.postalCode ?? "", isDefault: a.isDefault } : blank);
  }
  async function submit(e: React.FormEvent) { e.preventDefault(); if (await crud.save(editing?.id, f)) start(null); }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <ul className="space-y-2">
        {addresses.length === 0 && <li className="rounded-card bg-white p-8 text-center text-sm text-muted">No saved addresses yet.</li>}
        {addresses.map((a) => (
          <li key={a.id} className="rounded-card bg-white p-4 text-sm">
            <div className="flex items-start justify-between gap-2">
              <div><b>{a.label || a.name}</b>{a.isDefault && <span className="ml-2 rounded bg-brand-light px-1.5 text-xs font-semibold text-brand">Default</span>}
                <p className="mt-1">{a.name} · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ""}<br />{[a.city, a.region, a.postalCode].filter(Boolean).join(", ")}, {a.country}</p></div>
              <div className="whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(a)}>Edit</button>
                <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm("Delete this address?")) void crud.remove(a.id); }}>Delete</button></div>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? "Edit address" : "New address"}</h2>
        <TextField label="Label (e.g. Home)" value={f.label} maxLength={40} onChange={(v) => set("label", v)} />
        <TextField label="Full name" value={f.name} required maxLength={80} onChange={(v) => set("name", v)} />
        <TextField label="Phone" type="tel" value={f.phone} required onChange={(v) => set("phone", v)} />
        <TextField label="Country code" value={f.country} required maxLength={2} placeholder="e.g. KE" onChange={(v) => set("country", v.toUpperCase())} />
        <TextField label="Region / state" value={f.region} onChange={(v) => set("region", v)} />
        <TextField label="City / town" value={f.city} required onChange={(v) => set("city", v)} />
        <TextField label="Street address" value={f.line1} required onChange={(v) => set("line1", v)} />
        <TextField label="Apartment, landmark" value={f.line2} onChange={(v) => set("line2", v)} />
        <TextField label="Postal code" value={f.postalCode} onChange={(v) => set("postalCode", v)} />
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.isDefault} onChange={(e) => set("isDefault", e.target.checked)} /> Make this my default address</label>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Add address"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
