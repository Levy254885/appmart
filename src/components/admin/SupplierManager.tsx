"use client";
import { useState } from "react";
import type { AdminSupplier } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

const blank = { name: "", email: "", phone: "", country: "", address: "", paymentTerms: "", deliveryTerms: "", status: "active" as "active" | "inactive" };

function TextField({ label, value, onChange, ...p }: { label: string; value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <label className="block text-sm"><span className="font-semibold">{label}</span><input {...p} className={fieldClass} value={value} onChange={(e) => onChange(e.target.value)} /></label>
  );
}

export function SupplierManager({ suppliers }: { suppliers: AdminSupplier[] }) {
  const crud = useCrud("/api/admin/suppliers");
  const [editing, setEditing] = useState<AdminSupplier | null>(null);
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));

  function start(s: AdminSupplier | null) {
    setEditing(s);
    crud.setError(null);
    setF(s ? { name: s.name, email: s.email ?? "", phone: s.phone ?? "", country: s.country, address: s.address ?? "", paymentTerms: s.paymentTerms ?? "", deliveryTerms: s.deliveryTerms ?? "", status: s.status } : blank);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await crud.save(editing?.id, f)) start(null);
  }
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="overflow-x-auto rounded-card bg-white">
        {suppliers.length === 0 ? <p className="p-8 text-center text-sm text-muted">No suppliers yet.</p> : (
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Supplier</th><th className="p-3 font-medium">Country</th><th className="p-3 font-medium">Products</th><th className="p-3 font-medium">Status</th><th /></tr></thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className="border-b last:border-0 align-top">
                  <td className="p-3 font-medium">{s.name}<span className="block text-xs font-normal text-muted">{[s.email, s.phone].filter(Boolean).join(" · ") || "No contact details"}</span>
                    {s.deliveryTerms && <span className="block text-xs font-normal text-muted">Delivery: {s.deliveryTerms}</span>}</td>
                  <td className="p-3">{s.country}</td>
                  <td className="p-3">{s.productCount}</td>
                  <td className="p-3">{s.status}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    <button type="button" className="font-semibold text-brand" onClick={() => start(s)}>Edit</button>
                    <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${s.name}"?`)) void crud.remove(s.id); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? `Edit ${editing.name}` : "New supplier"}</h2>
        <TextField label="Name" value={f.name} onChange={(v) => set("name", v)} required maxLength={120} />
        <TextField label="Email" value={f.email} onChange={(v) => set("email", v)} type="email" />
        <TextField label="Phone" value={f.phone} onChange={(v) => set("phone", v)} type="tel" />
        <TextField label="Country code" value={f.country} onChange={(v) => set("country", v)} required maxLength={2} placeholder="e.g. CN" />
        <TextField label="Address" value={f.address} onChange={(v) => set("address", v)} />
        <TextField label="Payment terms" value={f.paymentTerms} onChange={(v) => set("paymentTerms", v)} />
        <TextField label="Delivery terms" value={f.deliveryTerms} onChange={(v) => set("deliveryTerms", v)} />
        <label className="block text-sm"><span className="font-semibold">Status</span>
          <select className={fieldClass} value={f.status} onChange={(e) => set("status", e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select>
        </label>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Add supplier"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
