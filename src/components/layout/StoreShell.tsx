import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { CategoryNav } from "@/components/layout/CategoryNav";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { MobileBottomNav } from "@/components/layout/MobileBottomNav";
import { getCategoriesWithProducts } from "@/services/catalog";
import { getPublicSettings } from "@/services/settings";

export async function StoreShell({ children }: { children: React.ReactNode }) {
  const [all, settings] = await Promise.all([getCategoriesWithProducts(), getPublicSettings()]);
  const categories = all.filter((c) => !c.parentId);
  return (
    <>
      <AnnouncementBar messages={settings.announcements} />
      <Header />
      <CategoryNav categories={categories} />
      <main className="min-h-[60vh] min-w-0 bg-surface">{children}</main>
      <Footer business={settings.business} />
      <MobileBottomNav />
    </>
  );
}
