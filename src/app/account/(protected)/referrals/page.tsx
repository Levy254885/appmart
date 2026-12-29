import type { Metadata } from "next";
import { Container } from "@/components/ui/Container";
import { CopyText } from "@/components/account/CopyText";
import { siteConfig } from "@/config/site";
import { requireUser } from "@/lib/auth/server";
import { ensureReferralCode, getReferralConfig, listMyRewards } from "@/services/referral";

export const metadata: Metadata = { title: "Referrals", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Page() {
  const s = await requireUser("/account/referrals");
  const cfg = await getReferralConfig();
  if (!cfg.enabled) return <Container className="py-4"><h1 className="text-lg font-bold">Referrals</h1><p className="mt-3 rounded-card bg-white p-6 text-sm text-muted">The referral program is not running right now.</p></Container>;
  const [code, rewards] = await Promise.all([ensureReferralCode(s.uid), listMyRewards(s.uid)]);
  const link = `${siteConfig.url.replace(/\/$/, "")}/?ref=${code}`;
  return (
    <Container className="space-y-3 py-4">
      <h1 className="text-lg font-bold">Refer a friend</h1>
      <section className="space-y-2 rounded-card bg-white p-4 text-sm">
        <p>Your friend gets <b>{cfg.referredPercent}% off</b> their first order. When it is paid, you get a one-time <b>{cfg.referrerPercent}% off</b> coupon.</p>
        <p className="font-semibold">Your code</p><CopyText text={code} />
        <p className="font-semibold">Your link</p><CopyText text={link} />
        <p className="text-xs text-muted">Codes work once per friend, on their first paid order, and cannot be used on your own orders.</p>
      </section>
      <section className="rounded-card bg-white p-4 text-sm">
        <h2 className="mb-2 font-bold">Your rewards</h2>
        {rewards.length === 0 ? <p className="text-muted">No rewards yet.</p> : <ul className="space-y-1">{rewards.map((r) => <li key={r.code}><span className="font-mono font-semibold">{r.code}</span>: {r.percent}% off · {r.used ? "used" : r.expiresAt && new Date(r.expiresAt) < new Date() ? "expired" : "ready to use at checkout"}{r.expiresAt && !r.used && ` (until ${new Date(r.expiresAt).toLocaleDateString()})`}</li>)}</ul>}
      </section>
    </Container>
  );
}
