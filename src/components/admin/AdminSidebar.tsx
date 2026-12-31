"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils/cn";

const live = [
  { href: "/admin/dashboard", label: "Overview" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/fulfilment", label: "Fulfilment" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/shipping", label: "Shipping" },
  { href: "/admin/inventory", label: "Inventory" },
  { href: "/admin/suppliers", label: "Suppliers" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/promotions", label: "Promotions" },
  { href: "/admin/bundles", label: "Bundles" },
  { href: "/admin/affiliates", label: "Affiliates" },
  { href: "/admin/flash-sales", label: "Flash sales" },
  { href: "/admin/banners", label: "Banners" },
  { href: "/admin/pages", label: "Pages" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/system", label: "System check" },
];
// Listed so the roadmap is visible; these are not links until they exist.
const soon: string[] = [];

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="border-b bg-white md:min-h-screen md:w-52 md:shrink-0 md:border-b-0 md:border-r">
      <div className="px-4 py-3 text-sm font-bold">Admin</div>
      <nav aria-label="Admin" className="no-scrollbar flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible">
        {live.map((l) => {
          const active = pathname === l.href || (l.href !== "/admin/dashboard" && pathname.startsWith(l.href));
          return (
            <Link key={l.href} href={l.href} className={cn("shrink-0 rounded-card px-3 py-2 text-sm", active ? "bg-brand-light font-semibold text-brand" : "hover:bg-surface")}>
              {l.label}
            </Link>
          );
        })}
        {soon.length > 0 && <div className="hidden px-3 pb-1 pt-3 text-xs font-semibold text-muted md:block">Coming next</div>}
        {soon.map((s) => (
          <span key={s} aria-disabled className="hidden px-3 py-1.5 text-sm text-muted/70 md:block">{s}</span>
        ))}
        <Link href="/" className="shrink-0 rounded-card px-3 py-2 text-sm text-muted hover:bg-surface md:mt-3">View store</Link>
      </nav>
    </aside>
  );
}
