import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { PAGE_DEFS } from "@/config/pages";
import { sitemapData } from "@/services/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url.replace(/\/$/, "");
  const { products, categories } = await sitemapData();
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    { url: `${base}/deals`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/bundles`, changeFrequency: "daily", priority: 0.6 },
    ...categories.map((c) => ({ url: `${base}/category/${c.slug}`, changeFrequency: "daily" as const, priority: 0.7 })),
    ...products.map((p) => ({ url: `${base}/products/${p.slug}`, lastModified: p.updatedAt, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...PAGE_DEFS.map((p) => ({ url: `${base}/pages/${p.slug}`, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
