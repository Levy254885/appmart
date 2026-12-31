import type { Metadata } from "next";
import { StoreShell } from "@/components/layout/StoreShell";
import { CheckoutForm } from "@/components/checkout/CheckoutForm";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";
import { getPaymentConfig, listShippingCountries, paymentsReady } from "@/services/checkout/config";
import { listAddresses } from "@/services/addresses";
import { getCustomer } from "@/services/users";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const session = await requireUser("/checkout");
  const [cfg, countries, customer, addresses] = await Promise.all([getPaymentConfig(), listShippingCountries(), getCustomer(session.uid), listAddresses(session.uid)]);
  const unavailable = !paymentsReady(cfg) ? "Online payments are not set up yet." : countries.length === 0 ? "Delivery destinations have not been set up yet." : null;
  return (
    <StoreShell>
      <Container className="py-4">
        <h1 className="mb-3 text-lg font-bold">Checkout</h1>
        {unavailable ? (
          <div className="rounded-card bg-white p-8 text-center"><p className="font-semibold">Checkout is not available right now</p><p className="mt-1 text-sm text-muted">{unavailable} Please try again later.</p></div>
        ) : (
          <CheckoutForm addresses={addresses} countries={countries} methods={cfg.methods} defaults={{ name: customer?.name ?? "", phone: customer?.phone ?? "", country: customer?.country ?? "" }} />
        )}
      </Container>
    </StoreShell>
  );
}
