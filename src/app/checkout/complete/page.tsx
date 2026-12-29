import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StoreShell } from "@/components/layout/StoreShell";
import { TrackEvent } from "@/components/TrackEvent";
import { ClearCart } from "@/components/checkout/ClearCart";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";
import { adminDb } from "@/lib/firebase/admin";
import { finalizeByReference, type FinalizeResult } from "@/services/checkout/finalize";

export const metadata: Metadata = { title: "Payment status", robots: { index: false } };
export const dynamic = "force-dynamic";

const MESSAGES: Record<string, { title: string; body: string }> = {
  paid: { title: "Payment received", body: "Thank you! Your order is confirmed and we are preparing it." },
  already_paid: { title: "Payment received", body: "Your order is confirmed." },
  pending: { title: "Waiting for payment", body: "We have not received confirmation from Paystack yet. If you completed the payment, this page will update within a few minutes: refresh it, or check your orders." },
  failed: { title: "Payment was not completed", body: "You have not been charged. Your items were released; you can try again from your cart." },
  mismatch: { title: "We need to review this payment", body: "The amount we received did not match your order, so we did not confirm it. Our team will contact you. Please keep your payment reference." },
  error: { title: "We could not confirm the payment yet", body: "This is usually temporary. Check your orders in a few minutes. If you were charged, your order will be confirmed automatically." },
};

export default async function CompletePage({ searchParams }: { searchParams: Promise<{ reference?: string; trxref?: string }> }) {
  const sp = await searchParams;
  const reference = sp.reference ?? sp.trxref ?? "";
  const session = await requireUser("/account/orders");
  if (!/^[A-Za-z0-9.=-]{8,100}$/.test(reference)) notFound();

  const found = await adminDb().collection("orders").where("paymentReference", "==", reference).limit(1).get();
  const doc = found.docs[0];
  if (!doc || doc.data().customerId !== session.uid) notFound();

  let result: FinalizeResult | { state: "error" };
  try { result = await finalizeByReference(reference); } catch { result = { state: "error" }; }
  const msg = MESSAGES[result.state] ?? MESSAGES.error!;
  const ok = result.state === "paid" || result.state === "already_paid";
  // Count a sale only when Paystack confirmed it and the order is not flagged (e.g. paid after cancellation).
  const fresh = ok ? (await doc.ref.get()).data() : undefined;
  const countable = Boolean(fresh && fresh.paymentStatus === "paid" && !fresh.needsAttention);

  return (
    <StoreShell>
      <Container className="py-8">
        <div className="mx-auto max-w-md rounded-card bg-white p-6 text-center">
          {ok && <ClearCart />}
          {countable && fresh && <TrackEvent event={{ type: "purchase", transactionId: String(fresh.orderNumber), currency: String(fresh.currency), value: Number(fresh.total), items: (fresh.items as Array<{ productId: string; name: string; unitPrice: number; qty: number }>).map((i) => ({ id: i.productId, name: i.name, price: i.unitPrice, qty: i.qty })) }} />}
          <h1 className={`text-lg font-bold ${ok ? "text-success" : ""}`}>{msg.title}</h1>
          <p className="mt-2 text-sm text-muted">{msg.body}</p>
          <p className="mt-3 text-sm">Order <b>{doc.data().orderNumber}</b></p>
          <Link href={`/account/orders/${doc.id}`} className="mt-4 inline-block font-semibold text-brand hover:underline">View order</Link>
        </div>
      </Container>
    </StoreShell>
  );
}
