"use client";
import { useState } from "react";
import type { OrderView } from "@/types/orders";
import { nextStatuses } from "@/lib/orders/status";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, useCrud } from "@/lib/admin/use-crud";
import { statusLabel } from "@/components/orders/OrderSummary";

export function OrderActions({ order: o }: { order: OrderView }) {
  const crud = useCrud("/api/admin/orders");
  const next = nextStatuses(o.status);
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [track, setTrack] = useState({ courier: o.tracking?.courier ?? "", trackingNumber: o.tracking?.trackingNumber ?? "", eta: "" });
  const [refund, setRefund] = useState({ amount: "", reason: "", restock: false });
  const [done, setDone] = useState<string | null>(null);
  const refundable = ["paid", "partially_refunded"].includes(o.paymentStatus);
  const left = Math.round((o.total - o.refundedTotal) * 100) / 100;

  async function go(label: string, p: Promise<boolean>) { setDone((await p) ? label : null); }

  return (
    <div className="space-y-3">
      {crud.error && <p role="alert" className="rounded-card border border-danger bg-white p-3 text-sm text-danger">{crud.error}</p>}
      {done && <p role="status" className="text-sm text-success">{done}</p>}

      <form className="space-y-2 rounded-card bg-white p-4 text-sm" onSubmit={(e) => { e.preventDefault(); void go("Status updated.", crud.request(`/api/admin/orders/${o.id}`, "PATCH", { status, note: note || undefined })); }}>
        <h2 className="font-bold">Update status</h2>
        {next.length === 0 ? <p className="text-muted">No manual status changes are available for a &quot;{statusLabel(o.status)}&quot; order.</p> : (<>
          <select className={fieldClass} value={status} required onChange={(e) => setStatus(e.target.value)} aria-label="New status"><option value="">Move to…</option>{next.map((s) => <option key={s} value={s}>{statusLabel(s)}</option>)}</select>
          <input className={fieldClass} value={note} maxLength={300} placeholder="Note (optional)" onChange={(e) => setNote(e.target.value)} aria-label="Note" />
          <Button type="submit" disabled={crud.busy || !status}>Update</Button>
          {status === "cancelled" && <p className="text-xs text-muted">Cancelling releases the reserved stock. Paid orders must be refunded instead.</p>}
        </>)}
      </form>

      <form className="space-y-2 rounded-card bg-white p-4 text-sm" onSubmit={(e) => { e.preventDefault(); void go("Tracking saved.", crud.request(`/api/admin/orders/${o.id}`, "PATCH", { tracking: { courier: track.courier, trackingNumber: track.trackingNumber, estimatedDelivery: fromLocalInput(track.eta) } })); }}>
        <h2 className="font-bold">Tracking</h2>
        <input className={fieldClass} value={track.courier} required placeholder="Courier" onChange={(e) => setTrack((t) => ({ ...t, courier: e.target.value }))} aria-label="Courier" />
        <input className={fieldClass} value={track.trackingNumber} required placeholder="Tracking number" onChange={(e) => setTrack((t) => ({ ...t, trackingNumber: e.target.value }))} aria-label="Tracking number" />
        <label className="block text-xs text-muted">Estimated delivery (optional)<input type="datetime-local" className={fieldClass} value={track.eta} onChange={(e) => setTrack((t) => ({ ...t, eta: e.target.value }))} /></label>
        <Button type="submit" variant="outline" disabled={crud.busy}>Save tracking</Button>
      </form>

      {refundable && (
        <form className="space-y-2 rounded-card bg-white p-4 text-sm" onSubmit={(e) => { e.preventDefault(); if (!window.confirm("Send this refund request to Paystack? It cannot be undone.")) return; void go("Refund requested. It completes when Paystack confirms it.", crud.request(`/api/admin/orders/${o.id}/refund`, "POST", { amount: refund.amount || undefined, reason: refund.reason, restock: refund.restock })); }}>
          <h2 className="font-bold">Refund</h2>
          <input className={fieldClass} type="number" min={0} step="0.01" max={left} value={refund.amount} placeholder={`Amount (blank = full remaining ${left})`} onChange={(e) => setRefund((r) => ({ ...r, amount: e.target.value }))} aria-label="Refund amount" />
          <input className={fieldClass} value={refund.reason} required minLength={3} maxLength={300} placeholder="Reason" onChange={(e) => setRefund((r) => ({ ...r, reason: e.target.value }))} aria-label="Reason" />
          <label className="flex items-center gap-2"><input type="checkbox" checked={refund.restock} onChange={(e) => setRefund((r) => ({ ...r, restock: e.target.checked }))} /> Return items to stock (full refunds only)</label>
          <Button type="submit" variant="outline" className="border-danger text-danger" disabled={crud.busy}>Request refund</Button>
        </form>
      )}
    </div>
  );
}
