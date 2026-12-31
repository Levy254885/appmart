"use client";
import { useState } from "react";
import type { AdminCoupon } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, toLocalInput, useCrud } from "@/lib/admin/use-crud";

const blank = { code: "", type: "percent" as AdminCoupon["type"], value: "10", currency: "", minSubtotal: "", maxUses: "", startsAt: "", expiresAt: "", active: true, description: "" };
const describe = (c: AdminCoupon) => (c.type === "percent" ? `${c.value}% off` : c.type === "fixed" ? `${c.value} ${c.currency} off` : "Free shipping");

export function CouponManager({ coupons }: { coupons: AdminCoupon[] }) {
  const crud = useCrud("/api/admin/coupons");
  const [editing, setEditing] = useState<AdminCoupon | null>(null);
  const [f, setF] = useState(blank);
  const set = <K extends keyof typeof blank>(k: K, v: (typeof blank)[K]) => setF((s) => ({ ...s, [k]: v }));

  function start(c: AdminCoupon | null) {
    setEditing(c);
    crud.setError(null);
    setF(c ? { code: c.code, type: c.type, value: String(c.value), currency: c.currency ?? "", minSubtotal: c.minSubtotal !== undefined ? String(c.minSubtotal) : "", maxUses: c.maxUses !== undefined ? String(c.maxUses) : "", startsAt: toLocalInput(c.startsAt), expiresAt: toLocalInput(c.expiresAt), active: c.active, description: c.description ?? "" } : blank);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await crud.save(editing?.code, {
      code: f.code, type: f.type, value: Number(f.value || 0), currency: f.currency || undefined, minSubtotal: f.minSubtotal || undefined,
      maxUses: f.maxUses || undefined, startsAt: fromLocalInput(f.startsAt), expiresAt: fromLocalInput(f.expiresAt), active: f.active, description: f.description || undefined,
    });
    if (ok) start(null);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="overflow-x-auto rounded-card bg-white">
        {coupons.length === 0 ? <p className="p-8 text-center text-sm text-muted">No coupons yet.</p> : (
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Code</th><th className="p-3 font-medium">Discount</th><th className="p-3 font-medium">Used</th><th className="p-3 font-medium">Status</th><th /></tr></thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.code} className="border-b last:border-0">
                  <td className="p-3 font-mono font-semibold">{c.code}{c.description && <span className="block font-sans text-xs font-normal text-muted">{c.description}</span>}</td>
                  <td className="p-3">{describe(c)}{c.minSubtotal !== undefined && <span className="block text-xs text-muted">min {c.minSubtotal}</span>}</td>
                  <td className="p-3">{c.usedCount}{c.maxUses !== undefined ? ` / ${c.maxUses}` : ""}</td>
                  <td className="p-3">{!c.active ? "Off" : c.expiresAt && new Date(c.expiresAt) < new Date() ? "Expired" : "Active"}</td>
                  <td className="p-3 text-right whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(c)}>Edit</button>
                    <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete ${c.code}?`)) void crud.remove(c.code); }}>Delete</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? `Edit ${editing.code}` : "New coupon"}</h2>
        <label className="block text-sm"><span className="font-semibold">Code</span><input className={`${fieldClass} font-mono uppercase`} value={f.code} required disabled={Boolean(editing)} maxLength={32} onChange={(e) => set("code", e.target.value.toUpperCase())} /></label>
        <label className="block text-sm"><span className="font-semibold">Type</span>
          <select className={fieldClass} value={f.type} onChange={(e) => set("type", e.target.value as AdminCoupon["type"])}><option value="percent">Percentage off</option><option value="fixed">Fixed amount off</option><option value="free_shipping">Free shipping</option></select></label>
        {f.type !== "free_shipping" && <label className="block text-sm"><span className="font-semibold">{f.type === "percent" ? "Percent (1-100)" : "Amount"}</span><input type="number" min={0} step="0.01" className={fieldClass} value={f.value} onChange={(e) => set("value", e.target.value)} /></label>}
        {f.type === "fixed" && <label className="block text-sm"><span className="font-semibold">Currency</span><input className={fieldClass} value={f.currency} maxLength={3} placeholder="e.g. USD" onChange={(e) => set("currency", e.target.value.toUpperCase())} /></label>}
        <label className="block text-sm"><span className="font-semibold">Minimum subtotal</span><input type="number" min={0} step="0.01" className={fieldClass} value={f.minSubtotal} onChange={(e) => set("minSubtotal", e.target.value)} /></label>
        <label className="block text-sm"><span className="font-semibold">Maximum total uses</span><input type="number" min={1} className={fieldClass} value={f.maxUses} onChange={(e) => set("maxUses", e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm"><span className="font-semibold">Starts</span><input type="datetime-local" className={fieldClass} value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} /></label>
          <label className="block text-sm"><span className="font-semibold">Expires</span><input type="datetime-local" className={fieldClass} value={f.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} /></label>
        </div>
        <label className="block text-sm"><span className="font-semibold">Internal note</span><input className={fieldClass} value={f.description} maxLength={200} onChange={(e) => set("description", e.target.value)} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => set("active", e.target.checked)} /> Active</label>
        <p className="text-xs text-muted">Coupons are validated and counted at checkout (Phase 5). Used count cannot be edited here.</p>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Create coupon"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
