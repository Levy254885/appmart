"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Customer } from "@/types";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/auth/Field";

export function ProfileForm({ customer }: { customer: Customer }) {
  const router = useRouter();
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [wa, setWa] = useState(Boolean(customer.whatsappOptIn));

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setStatus(null);
    const res = await fetch("/api/account/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: f.get("name"),
        phone: f.get("phone"),
        country: f.get("country"),
        currency: f.get("currency"),
        whatsappOptIn: wa,
      }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setStatus({ ok: true, text: "Profile saved." });
      router.refresh();
    } else {
      setStatus({ ok: false, text: "Could not save. Check the phone number, 2-letter country and 3-letter currency codes." });
    }
  }

  return (
    <form onSubmit={onSubmit} className="max-w-md space-y-3 rounded-card bg-white p-5">
      <Field label="Full name" name="name" defaultValue={customer.name} required maxLength={80} />
      <Field label="Email" value={customer.email} readOnly disabled />
      <Field label="Phone" name="phone" type="tel" defaultValue={customer.phone ?? ""} placeholder="+000 000 000 000" />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Country code" name="country" defaultValue={customer.country ?? ""} maxLength={2} placeholder="e.g. KE" />
        <Field label="Currency code" name="currency" defaultValue={customer.currency ?? ""} maxLength={3} placeholder="e.g. KES" />
      </div>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={wa} onChange={(e) => setWa(e.target.checked)} /><span>Send my order updates on WhatsApp <span className="block text-xs text-muted">Uses the phone number above, which must start with + and the country code (e.g. +254…). You can switch this off any time.</span></span></label>
      {status && <p role={status.ok ? "status" : "alert"} className={status.ok ? "text-sm text-success" : "text-sm text-danger"}>{status.text}</p>}
      <Button type="submit" disabled={busy}>Save changes</Button>
    </form>
  );
}
