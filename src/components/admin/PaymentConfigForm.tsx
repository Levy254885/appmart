"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";
import type { PaymentConfig } from "@/services/checkout/config";

export function PaymentConfigForm({ config, keyPresent }: { config: PaymentConfig; keyPresent: boolean }) {
  const crud = useCrud("/api/admin/settings/payments");
  const [cur, setCur] = useState(config.currencies.join(", "));
  const [m, setM] = useState(config.methods);
  const [saved, setSaved] = useState(false);
  return (
    <form className="max-w-2xl space-y-3 rounded-card bg-white p-4" onSubmit={async (e) => { e.preventDefault(); setSaved(await crud.put({ currencies: cur.split(",").map((c) => c.trim().toUpperCase()).filter(Boolean), methods: m })); }}>
      <h2 className="text-sm font-bold">Payments (Paystack)</h2>
      <p className={`text-xs ${keyPresent ? "text-success" : "text-danger"}`}>{keyPresent ? "Paystack secret key is set on the server." : "PAYSTACK_SECRET_KEY is not set. Checkout stays disabled until it is."}</p>
      <label className="block text-sm"><span className="font-semibold">Currencies your Paystack account can charge</span>
        <input className={fieldClass} value={cur} placeholder="e.g. KES, NGN" onChange={(e) => { setSaved(false); setCur(e.target.value); }} /></label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={m.card} onChange={(e) => { setSaved(false); setM((x) => ({ ...x, card: e.target.checked })); }} /> Card payments</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={m.mobile_money} onChange={(e) => { setSaved(false); setM((x) => ({ ...x, mobile_money: e.target.checked })); }} /> Mobile money (M-Pesa etc.)</label>
      <p className="text-xs text-muted">Enable only what your activated Paystack account supports for your markets. Customers are never offered anything you leave off.</p>
      {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
      {saved && <p role="status" className="text-sm text-success">Payment settings saved.</p>}
      <Button type="submit" disabled={crud.busy}>Save payment settings</Button>
    </form>
  );
}
