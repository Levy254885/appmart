import "server-only";
import { adminDb } from "@/lib/firebase/admin";

export interface Check { name: string; ok: boolean; detail: string; fix?: string }

const indexLink = (msg: string) => msg.match(/https:\/\/console\.firebase\.google\.com\S+/)?.[0]?.replace(/[)\].,]+$/, "");

async function check(name: string, fn: () => Promise<string>, fix?: string): Promise<Check> {
  try { return { name, ok: true, detail: await fn() }; }
  catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const link = indexLink(msg);
    return { name, ok: false, detail: link ? "Firestore needs an index for this query." : msg.slice(0, 200), fix: link ?? fix };
  }
}

/** Live checks against the real database (uncached) so an admin can see exactly why something is not showing. */
export async function runChecks() {
  const db = adminDb();
  const checks: Check[] = [];
  const env = (k: string) => Boolean(process.env[k]);

  checks.push(await check("Database connection", async () => { await db.collection("categories").limit(1).get(); return "Connected"; }, "Check FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY in Vercel."));
  checks.push(await check("Categories", async () => { const n = (await db.collection("categories").count().get()).data().count; return n ? `${n} categories` : "None yet: open Admin, Categories to add the standard set"; }));
  checks.push(await check("Products", async () => {
    const snap = await db.collection("products").select("status", "images").limit(5000).get();
    const by = { published: 0, draft: 0, archived: 0, noImage: 0 };
    for (const d of snap.docs) { const s = d.get("status") as "published" | "draft" | "archived"; by[s] = (by[s] ?? 0) + 1; if (!(d.get("images") ?? []).length) by.noImage++; }
    return `${by.published} published (visible in the store), ${by.draft} draft (hidden), ${by.archived} archived (hidden); ${by.noImage} without images`;
  }));
  checks.push(await check("Banners", async () => {
    const snap = await db.collection("banners").get();
    const live = snap.docs.filter((d) => d.data().active !== false && d.data().desktop?.url).length;
    return snap.empty ? "None yet" : `${snap.size} banners, ${live} active with an image`;
  }));
  checks.push(await check("Flash sales", async () => { const snap = await db.collection("flash_sales").get(); return snap.empty ? "None yet" : `${snap.size} flash sales`; }));
  checks.push(await check("Delivery methods", async () => { const snap = await db.collection("shipping_methods").where("active", "==", true).get(); return snap.empty ? "None: customers cannot check out until you add Admin, Shipping" : `${snap.size} active`; }));
  checks.push(await check("Payment settings", async () => {
    const d = (await db.collection("settings").doc("payments").get()).data();
    return d?.currencies?.length ? `Currencies: ${d.currencies.join(", ")}` : "Not set: Admin, Settings, Payments";
  }));

  const envs: Array<[string, string]> = [
    ["Paystack secret key", "PAYSTACK_SECRET_KEY"], ["Cron secret", "CRON_SECRET"], ["Cloudinary API secret", "CLOUDINARY_API_SECRET"],
    ["Public site address", "NEXT_PUBLIC_APP_URL"], ["Email sending (optional)", "RESEND_API_KEY"], ["Shared rate limiting (optional)", "UPSTASH_REDIS_REST_URL"],
  ];
  for (const [label, key] of envs) checks.push({ name: label, ok: env(key) || label.includes("optional"), detail: env(key) ? "Set" : label.includes("optional") ? "Not set (feature off)" : `Missing: add ${key} in Vercel and redeploy` });

  const recent = await db.collection("products").orderBy("createdAt", "desc").limit(8).get().then((s) =>
    s.docs.map((d) => {
      const x = d.data();
      const why = x.status !== "published" ? `hidden: status is ${x.status}` : !(x.images ?? []).length ? "visible, but has no image" : !x.categoryId ? "visible, but has no category" : "visible in the store";
      return { id: d.id, name: String(x.name ?? d.id), why };
    }),
  ).catch(() => []);
  return { checks, recent };
}
