"use client";
import { useState } from "react";
import type { AdminSupplierOrder } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, useCrud } from "@/lib/admin/use-crud";

export function FulfilmentActions({ so, suppliers }: { so: AdminSupplierOrder; suppliers: Array<{ id: string; name: string }> }) {
  const crud = useCrud("/api/admin/fulfilment");
  const [supplierId, setSupplierId] = useState(so.supplierId ?? "");
  const [note, setNote] = useState("");
  const [cost, setCost] = useState("");
  const [track, setTrack] = useState({ courier: "", trackingNumber: "", eta: "" });
  const act = (body: Record<string, unknown>) => crud.request(`/api/admin/fulfilment/${so.id}`, "PATCH", body);
  const input = "h-9 rounded border px-2 text-sm";

  return (
    <div className="mt-3 space-y-2 border-t pt-3 text-sm">
      {crud.error && <p role="alert" className="text-danger">{crud.error}</p>}

      {so.status === "pending" && (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label="Supplier" className={input} value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              <option value="">{so.supplierId ? "Change supplier…" : "Assign supplier…"}</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <Button type="button" variant="outline" className="h-9" disabled={crud.busy || !supplierId || supplierId === so.supplierId} onClick={() => void act({ action: "assign", supplierId })}>Assign</Button>
          </div>
          <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void act({ action: "confirm", note: note || undefined, actualCost: cost || undefined }); }}>
            <input aria-label="Confirmation note" className={`${input} min-w-0 flex-1`} placeholder="Confirmation note (optional)" value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />
            <input aria-label="Actual supplier cost" className={`${input} w-32`} type="number" min={0} step="0.01" placeholder="Actual cost" value={cost} onChange={(e) => setCost(e.target.value)} />
            <Button type="submit" className="h-9" disabled={crud.busy || !so.supplierId}>Supplier confirmed stock</Button>
          </form>
          {!so.supplierId && <p className="text-xs text-muted">Assign a supplier before confirming.</p>}
        </>
      )}

      {so.status === "confirmed" && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void act({ action: "dispatch", courier: track.courier, trackingNumber: track.trackingNumber, estimatedDelivery: fromLocalInput(track.eta) }); }}>
          <input aria-label="Courier" className={`${input} w-36`} required placeholder="Courier" value={track.courier} onChange={(e) => setTrack((t) => ({ ...t, courier: e.target.value }))} />
          <input aria-label="Tracking number" className={`${input} w-44`} required placeholder="Tracking number" value={track.trackingNumber} onChange={(e) => setTrack((t) => ({ ...t, trackingNumber: e.target.value }))} />
          <input aria-label="Estimated delivery" type="datetime-local" className={input} value={track.eta} onChange={(e) => setTrack((t) => ({ ...t, eta: e.target.value }))} />
          <Button type="submit" className="h-9" disabled={crud.busy}>Mark dispatched</Button>
        </form>
      )}

      {so.status === "dispatched" && <Button type="button" className="h-9" disabled={crud.busy} onClick={() => void act({ action: "deliver" })}>Mark delivered</Button>}
      {so.status === "unavailable" && <Button type="button" variant="outline" className="h-9" disabled={crud.busy} onClick={() => void act({ action: "reopen" })}>Re-open (found another source)</Button>}

      {(so.status === "pending" || so.status === "confirmed") && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm("Mark these items as unavailable? The order will be flagged for you to substitute or refund.")) void act({ action: "unavailable", note: note || "Supplier cannot supply" }); }}>
          <input aria-label="Reason unavailable" className={`${input} min-w-0 flex-1`} placeholder="Reason if unavailable" value={note} minLength={3} maxLength={300} onChange={(e) => setNote(e.target.value)} />
          <Button type="submit" variant="outline" className="h-9 border-danger text-danger" disabled={crud.busy}>Unavailable</Button>
        </form>
      )}
    </div>
  );
}
