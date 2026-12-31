import Link from "next/link";
import { StoreShell } from "@/components/layout/StoreShell";
import { Container } from "@/components/ui/Container";
import { requireUser } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

const nav = [
  { href: "/account/profile", label: "Profile" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/addresses", label: "Addresses" },
  { href: "/account/referrals", label: "Referrals" },
  { href: "/wishlist", label: "Wishlist" },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser();
  return (
    <StoreShell>
      <Container className="pt-4">
        <nav aria-label="Account" className="flex gap-2 text-sm">
          {nav.map((n) => (
            <Link key={n.href} href={n.href} className="rounded-full bg-white px-3 py-1.5 hover:text-brand">{n.label}</Link>
          ))}
        </nav>
      </Container>
      {children}
    </StoreShell>
  );
}
