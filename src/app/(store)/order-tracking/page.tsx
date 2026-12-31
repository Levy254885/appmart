import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";
import { findMyOrderByNumber } from "@/services/orders";

export const metadata: Metadata = { title: "Track an order", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await requireUser("/order-tracking");
  const q = ((await searchParams).q ?? "").trim().toUpperCase();
  let notFound = false;
  if (q) {
    const o = await findMyOrderByNumber(s.uid, q);
    if (o) redirect(`/account/orders/${o.id}`);
    notFound = true;
  }
  return (
    <Container className="py-6">
      <div className="mx-auto max-w-md rounded-card bg-white p-5">
        <h1 className="text-lg font-bold">Track an order</h1>
        <form className="mt-3 flex gap-2" role="search">
          <input name="q" defaultValue={q} placeholder="ORD-2027-000001" aria-label="Order number" className="h-10 min-w-0 flex-1 rounded-card border px-3 text-sm uppercase" />
          <button className="h-10 rounded-card bg-brand px-4 text-sm font-semibold text-white">Track</button>
        </form>
        {notFound && <p role="alert" className="mt-3 text-sm text-danger">We could not find that order on your account. Check the number in your confirmation.</p>}
      </div>
    </Container>
  );
}
