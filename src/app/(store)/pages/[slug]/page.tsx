import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Container } from "@/components/ui/Container";
import { PAGE_DEFS, pageDef } from "@/config/pages";
import { parseBlocks } from "@/lib/utils/blocks";
import { formatPrice } from "@/lib/utils/format";
import { getPaymentConfig, listAllShippingMethods } from "@/services/checkout/config";
import { getPage } from "@/services/pages";
import { getPublicSettings } from "@/services/settings";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const def = pageDef((await params).slug);
  return def ? { title: def.title, alternates: { canonical: `/pages/${def.slug}` } } : {};
}

async function Facts({ kind }: { kind: "shipping" | "payments" | "contact" }) {
  if (kind === "contact") {
    const b = (await getPublicSettings()).business;
    const rows = [["Email", b.supportEmail], ["Phone", b.supportPhone], ["WhatsApp", b.whatsapp], ["Address", b.address]].filter(([, v]) => v);
    return rows.length ? <dl className="mt-4 space-y-1 text-sm">{rows.map(([k, v]) => <div key={k} className="flex gap-2"><dt className="w-20 font-semibold">{k}</dt><dd>{v}</dd></div>)}</dl> : null;
  }
  if (kind === "shipping") {
    const methods = (await listAllShippingMethods().catch(() => [])).filter((m) => m.active);
    if (methods.length === 0) return <p className="mt-4 text-sm text-muted">Delivery destinations have not been published yet.</p>;
    return (
      <div className="mt-4"><h2 className="mb-2 text-base font-bold">Where we deliver</h2>
        <ul className="space-y-1 text-sm">{methods.map((m) => (
          <li key={m.id}><b>{m.country}{m.regions?.length ? ` (${m.regions.join(", ")})` : ""}</b>: {m.name}, {m.fee === 0 ? "free" : formatPrice(m.fee, m.currency)}, about {m.minDays === m.maxDays ? m.minDays : `${m.minDays}-${m.maxDays}`} days{m.freeOver !== undefined ? `, free over ${formatPrice(m.freeOver, m.currency)}` : ""}</li>
        ))}</ul></div>
    );
  }
  const cfg = await getPaymentConfig().catch(() => ({ currencies: [] as string[], methods: { card: false, mobile_money: false } }));
  const methods = [cfg.methods.card && "Card", cfg.methods.mobile_money && "Mobile money"].filter(Boolean);
  return methods.length && cfg.currencies.length ? (
    <div className="mt-4 text-sm"><h2 className="mb-2 text-base font-bold">Available at checkout</h2>
      <p>Payment methods: {methods.join(", ")}. Currencies: {cfg.currencies.join(", ")}.</p>
      <p className="mt-1">Payments are processed by Paystack. We do not see or store your full card details.</p></div>
  ) : <p className="mt-4 text-sm text-muted">Online payments are not open yet.</p>;
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const def = pageDef((await params).slug);
  if (!def) notFound();
  const doc = await getPage(def.slug);
  const published = doc?.published && doc.body.trim() ? doc : null;
  if (!published && !def.facts) {
    return (
      <Container className="py-6"><div className="mx-auto max-w-2xl rounded-card bg-white p-6">
        <h1 className="text-xl font-bold">{def.title}</h1>
        <p className="mt-3 text-sm text-muted">This page has not been published yet. If you have a question, please get in touch with us.</p>
      </div></Container>
    );
  }
  return (
    <Container className="py-6">
      <article className="mx-auto max-w-2xl rounded-card bg-white p-6">
        <h1 className="text-xl font-bold">{published?.title || def.title}</h1>
        <div className="mt-3 space-y-3 text-sm leading-6">
          {published && parseBlocks(published.body).map((b, i) =>
            b.type === "h2" ? <h2 key={i} className="pt-2 text-base font-bold">{b.text}</h2>
            : b.type === "ul" ? <ul key={i} className="list-inside list-disc space-y-1">{b.items.map((it, k) => <li key={k}>{it}</li>)}</ul>
            : <p key={i}>{b.lines.map((l, k) => <span key={k}>{k > 0 && <br />}{l}</span>)}</p>)}
        </div>
        {def.facts && <Facts kind={def.facts} />}
      </article>
    </Container>
  );
}
