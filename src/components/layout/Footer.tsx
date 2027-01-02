import Link from "next/link";
import { siteConfig } from "@/config/site";
import { CookieSettings } from "@/components/CookieSettings";
import { Container } from "@/components/ui/Container";
import type { PublicSettings } from "@/types/admin";

const links = [
  { href: "/pages/about", label: "About us" },
  { href: "/pages/contact", label: "Contact us" },
  { href: "/pages/faq", label: "FAQ" },
  { href: "/pages/shipping-policy", label: "Shipping policy" },
  { href: "/pages/returns-refunds", label: "Returns & refunds" },
  { href: "/pages/privacy", label: "Privacy policy" },
  { href: "/pages/terms", label: "Terms & conditions" },
  { href: "/pages/payment-information", label: "Payment information" },
  { href: "/pages/support", label: "Customer support" },
  { href: "/bundles", label: "Bundle deals" },
  { href: "/order-tracking", label: "Track an order" },
];

export function Footer({ business = {} }: { business?: PublicSettings["business"] }) {
  const name = business.name || siteConfig.name;
  const contact = [business.supportEmail, business.supportPhone, business.address].filter(Boolean);
  return (
    <footer className="mb-[calc(3.5rem+env(safe-area-inset-bottom))] mt-6 bg-surface lg:mb-0">
      <Container className="py-6">
        <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {links.map((l) => (
            <li key={l.href}><Link href={l.href} className="hover:text-brand">{l.label}</Link></li>
          ))}
        </ul>
        <div className="mt-3"><CookieSettings /></div>
        {contact.length > 0 && <p className="mt-4 text-sm text-muted">{contact.join(" · ")}</p>}
        <p className="mt-2 text-xs text-muted">© {new Date().getFullYear()} {business.registeredName || name}</p>
      </Container>
    </footer>
  );
}
