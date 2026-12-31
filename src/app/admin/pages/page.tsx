import Link from "next/link";
import { PageEditor } from "@/components/admin/PageEditor";
import { PAGE_DEFS, pageDef } from "@/config/pages";
import { listPageDocs } from "@/services/pages";

export const metadata = { title: "Pages" };

export default async function Page({ searchParams }: { searchParams: Promise<{ slug?: string }> }) {
  const docs = await listPageDocs();
  const def = pageDef((await searchParams).slug ?? "") ?? PAGE_DEFS[0]!;
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Policy and information pages</h1>
      <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
        <ul className="h-fit rounded-card bg-white p-2 text-sm">{PAGE_DEFS.map((p) => (
          <li key={p.slug}><Link href={`/admin/pages?slug=${p.slug}`} className={`flex justify-between rounded-card px-3 py-2 ${p.slug === def.slug ? "bg-brand-light font-semibold text-brand" : "hover:bg-surface"}`}>
            {p.title}<span className="text-xs text-muted">{docs.get(p.slug)?.published ? "live" : p.facts ? "auto" : "draft"}</span></Link></li>
        ))}</ul>
        <div className="space-y-2">
          <PageEditor slug={def.slug} defTitle={def.title} initial={docs.get(def.slug) ?? null} />
          {def.facts && <p className="text-xs text-muted">This page also shows live {def.facts === "shipping" ? "delivery methods" : def.facts === "payments" ? "payment methods" : "contact details from Settings"} automatically, even without text.</p>}
        </div>
      </div>
      <p className="text-xs text-muted">Starter text is a template, not legal advice. Nothing is published until you tick Published.</p>
    </div>
  );
}
