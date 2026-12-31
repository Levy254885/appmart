"use client";
import { useState } from "react";
import type { AdminAffiliate, CommissionRow } from "@/services/admin/affiliates";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";
import { formatPrice } from "@/lib/utils/format";

function Commission({ c }: { c: CommissionRow }) {
  const crud = useCrud("/api/admin/commissions");
  const set = (status: string) => crud.request(`/api/admin/commissions/${c.id}`, "PATCH", { status });
  return (
    <tr className="border-b last:border-0">
      <td className="py-2 pr-3 font-mono text-xs">{c.affiliateCode}</td><td className="pr-3">{c.orderNumber}</td><td className="pr-3">{formatPrice(c.amount, c.currency)}<span className="block text-xs text-muted">{c.percent}% of {formatPrice(c.base, c.currency)}</span></td>
      <td className="pr-3">{c.status}</td>
      <td className="whitespace-nowrap">
        {c.status === "pending" && <button type="button" disabled={crud.busy} className="font-semibold text-brand" onClick={() => void set("approved")}>Approve</button>}
        {c.status === "approved" && <><button type="button" disabled={crud.busy} className="font-semibold text-brand" onClick={() => void set("paid")}>Mark paid</button><button type="button" disabled={crud.busy} className="ml-3 text-muted" onClick={() => void set("pending")}>Back to pending</button></>}
        {crud.error && <span role="alert" className="ml-2 text-xs text-danger">{crud.error}</span>}
      </td>
    </tr>
  );
}

const blank = { name: "", email: "", code: "", commissionPercent: "10", status: "active", notes: "" };

export function AffiliateManager({ affiliates, commissions, siteUrl }: { affiliates: AdminAffiliate[]; commissions: CommissionRow[]; siteUrl: string }) {
  const crud = useCrud("/api/admin/affiliates");
  const [editing, setEditing] = useState<AdminAffiliate | null>(null);
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank, v: string) => setF((s) => ({ ...s, [k]: v }));
  function start(a: AdminAffiliate | null) { setEditing(a); crud.setError(null); setF(a ? { name: a.name, email: a.email ?? "", code: a.code, commissionPercent: String(a.commissionPercent), status: a.status, notes: a.notes ?? "" } : blank); }
  async function submit(e: React.FormEvent) { e.preventDefault(); if (await crud.save(editing?.id, { ...f, commissionPercent: Number(f.commissionPercent) })) start(null); }
  const money = (n: number) => n.toFixed(2);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="overflow-x-auto rounded-card bg-white">
          {affiliates.length === 0 ? <p className="p-8 text-center text-sm text-muted">No affiliates yet.</p> : (
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Affiliate</th><th className="p-3 font-medium">Rate</th><th className="p-3 font-medium">Pending</th><th className="p-3 font-medium">Approved</th><th className="p-3 font-medium">Paid</th><th /></tr></thead>
              <tbody>{affiliates.map((a) => (
                <tr key={a.id} className="border-b last:border-0 align-top">
                  <td className="p-3 font-medium">{a.name} <span className="text-xs font-normal text-muted">({a.status})</span><span className="block break-all text-xs font-normal text-muted">{siteUrl}/?aff={a.code}</span></td>
                  <td className="p-3">{a.commissionPercent}%</td><td className="p-3">{money(a.pending)}</td><td className="p-3">{money(a.approved)}</td><td className="p-3">{money(a.paid)}</td>
                  <td className="p-3 text-right whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(a)}>Edit</button><button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete ${a.name}?`)) void crud.remove(a.id); }}>Delete</button></td>
                </tr>))}</tbody>
            </table>
          )}
        </div>
        <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4 text-sm">
          <h2 className="font-bold">{editing ? `Edit ${editing.name}` : "New affiliate"}</h2>
          <label className="block"><span className="font-semibold">Name</span><input className={fieldClass} value={f.name} required maxLength={80} onChange={(e) => set("name", e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Email</span><input className={fieldClass} type="email" value={f.email} onChange={(e) => set("email", e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Tracking code</span><input className={`${fieldClass} font-mono uppercase`} value={f.code} required disabled={Boolean(editing)} maxLength={32} onChange={(e) => set("code", e.target.value.toUpperCase())} /></label>
          <label className="block"><span className="font-semibold">Commission % (on net merchandise value)</span><input className={fieldClass} type="number" min={0.1} max={50} step="0.1" value={f.commissionPercent} onChange={(e) => set("commissionPercent", e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Status</span><select className={fieldClass} value={f.status} onChange={(e) => set("status", e.target.value)}><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <label className="block"><span className="font-semibold">Notes</span><input className={fieldClass} value={f.notes} maxLength={300} onChange={(e) => set("notes", e.target.value)} /></label>
          {crud.error && <p role="alert" className="text-danger">{crud.error}</p>}
          <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save" : "Add affiliate"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
        </form>
      </div>
      <section className="rounded-card bg-white p-4">
        <h2 className="mb-2 text-sm font-bold">Commissions</h2>
        {commissions.length === 0 ? <p className="text-sm text-muted">No commissions yet. They are created automatically when an order that came through an affiliate link is paid.</p> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="border-b text-xs text-muted"><tr><th className="py-2 pr-3 font-medium">Affiliate</th><th className="pr-3 font-medium">Order</th><th className="pr-3 font-medium">Commission</th><th className="pr-3 font-medium">Status</th><th /></tr></thead><tbody>{commissions.map((c) => <Commission key={c.id} c={c} />)}</tbody></table></div>
        )}
        <p className="mt-2 text-xs text-muted">Commission is on goods after discounts (shipping excluded). Refunds reduce or reverse it automatically. If a commission was already paid, a clawback amount is recorded on it. Paying affiliates is done outside this system; mark it paid once you have.</p>
      </section>
    </div>
  );
}
