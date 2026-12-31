import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { CheckPayment } from "@/components/orders/CheckPayment";
import { OrderSummary, statusLabel } from "@/components/orders/OrderSummary";
import { requireUser } from "@/lib/auth/server";
import { ReviewForm } from "@/components/reviews/ReviewForm";
import { getMyOrder } from "@/services/orders";
import { reviewedIndexes } from "@/services/reviews";
import { getPublicSettings } from "@/services/settings";

export const metadata: Metadata = { title: "Order", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await requireUser(`/account/orders/${id}`);
  const o = await getMyOrder(s.uid, id);
  if (!o) notFound();
  const reviewed = o.status === "delivered" ? await reviewedIndexes(s.uid, o.id) : new Map<number, string>();
  const photosEnabled = o.status === "delivered" && (await getPublicSettings()).reviewPhotos;
  const payable = o.paymentStatus === "pending" && o.paymentUrl && o.expiresAt && new Date(o.expiresAt) > new Date();
  return (
    <Container className="space-y-3 py-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><h1 className="text-lg font-bold">Order {o.orderNumber}</h1><p className="text-sm text-muted">{statusLabel(o.status)} · payment {o.paymentStatus.replace(/_/g, " ")}</p></div>
        <Link href="/account/orders" className="text-sm font-semibold text-brand hover:underline">All orders</Link>
      </div>
      {o.paymentStatus === "pending" && (
        <div className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3 text-sm">
          <span>{payable ? "Your items are reserved until you pay." : "This order is waiting for payment."}</span>
          {payable && <a href={o.paymentUrl} className="font-semibold text-brand hover:underline">Complete payment</a>}
          <CheckPayment reference={o.paymentReference} />
        </div>
      )}
      <OrderSummary order={o} />
      {o.status === "delivered" && (
        <section className="space-y-4 rounded-card bg-white p-4">
          <h2 className="text-sm font-bold">Review your items</h2>
          {o.items.map((i, idx) => reviewed.has(idx)
            ? <p key={idx} className="text-sm text-muted">{i.name}: thanks, your review is {reviewed.get(idx) === "approved" ? "published" : reviewed.get(idx) === "rejected" ? "not published" : "waiting to be checked"}.</p>
            : <ReviewForm key={idx} orderId={o.id} itemIndex={idx} itemName={i.name} photosEnabled={photosEnabled} />)}
        </section>
      )}
    </Container>
  );
}
