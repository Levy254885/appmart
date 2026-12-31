"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function CheckPayment({ reference }: { reference: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  async function check() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/payments/paystack/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reference }) }).catch(() => null);
    const data = await res?.json().catch(() => null);
    setBusy(false);
    setMsg(res?.ok ? (data.state === "paid" || data.state === "already_paid" ? "Payment confirmed." : "Paystack has not confirmed a payment yet.") : (data?.error ?? "Could not check right now."));
    router.refresh();
  }
  return <span className="inline-flex items-center gap-2"><Button type="button" variant="outline" disabled={busy} onClick={check}>Check payment status</Button>{msg && <span role="status" className="text-xs text-muted">{msg}</span>}</span>;
}
