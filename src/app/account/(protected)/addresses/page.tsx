import type { Metadata } from "next";
import { AddressManager } from "@/components/account/AddressManager";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";
import { listAddresses } from "@/services/addresses";

export const metadata: Metadata = { title: "Addresses", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const s = await requireUser("/account/addresses");
  return (
    <Container className="space-y-3 py-4">
      <h1 className="text-lg font-bold">Saved addresses</h1>
      <AddressManager addresses={await listAddresses(s.uid)} />
    </Container>
  );
}
