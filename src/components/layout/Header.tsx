import Image from "next/image";
import Link from "next/link";
import { Heart, Package, User } from "lucide-react";
import { siteConfig } from "@/config/site";
import { Container } from "@/components/ui/Container";
import { CartLink } from "@/components/layout/CartLink";
import { AccountMenu } from "@/components/layout/AccountMenu";
import { SearchBox } from "@/components/layout/SearchBox";

function HeaderLink({ href, label, icon: Icon }: { href: string; label: string; icon: typeof User }) {
  return (
    <Link href={href} className="hidden items-center gap-1.5 text-sm font-medium hover:text-brand lg:flex">
      <Icon className="h-5 w-5" />
      {label}
    </Link>
  );
}

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b bg-white">
      <Container className="flex h-14 items-center gap-3 lg:h-16 lg:gap-6">
        <Link href="/" aria-label={siteConfig.name} className="shrink-0">
          <Image src="/logo.svg" alt={siteConfig.name} width={128} height={32} priority />
        </Link>

        <SearchBox />

        <nav className="flex items-center gap-4">
          <AccountMenu />
          <HeaderLink href="/account/orders" label="Orders" icon={Package} />
          <HeaderLink href="/wishlist" label="Wishlist" icon={Heart} />
          <CartLink />
        </nav>
      </Container>
    </header>
  );
}
