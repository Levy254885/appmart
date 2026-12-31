"use client";
import { useState } from "react";
import type { ReferralConfig } from "@/services/referral";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

export function ReferralSettingsForm({ config }: { config: ReferralConfig }) {
  const crud = useCrud("/api/admin/settings/referral");
  const [f, setF] = useState({ ...config, referredPercent: String(config.referredPercent), referrerPercent: String(config.referrerPercent), rewardValidDays: String(config.rewardValidDays) });
  const [saved, setSaved] = useState(false);
  const num = (k: "referredPercent" | "referrerPercent" | "rewardValidDays", label: string, min: number, max: number) => (
    <label className="block text-sm"><span className="font-semibold">{label}</span><input className={fieldClass} type="number" min={min} max={max} value={f[k]} onChange={(e) => { setSaved(false); setF((s) => ({ ...s, [k]: e.target.value })); }} /></label>
  );
  return (
    <form className="max-w-2xl space-y-3 rounded-card bg-white p-4" onSubmit={async (e) => { e.preventDefault(); setSaved(await crud.put({ enabled: f.enabled, referredPercent: Number(f.referredPercent), referrerPercent: Number(f.referrerPercent), rewardValidDays: Number(f.rewardValidDays) })); }}>
      <h2 className="text-sm font-bold">Referral program</h2>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.enabled} onChange={(e) => { setSaved(false); setF((s) => ({ ...s, enabled: e.target.checked })); }} /> Enable referral codes</label>
      {num("referredPercent", "Friend's discount on their first order (%)", 1, 50)}
      {num("referrerPercent", "Referrer's reward coupon after that order is paid (% off)", 1, 50)}
      {num("rewardValidDays", "Reward coupon valid for (days)", 7, 365)}
      <p className="text-xs text-muted">Every customer gets their own code in My account, Referrals. A friend can use a code once, on their first paid order, and never their own code. The reward is a single-use coupon only the referrer can use.</p>
      {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
      {saved && <p role="status" className="text-sm text-success">Referral settings saved.</p>}
      <Button type="submit" disabled={crud.busy}>Save referral settings</Button>
    </form>
  );
}
