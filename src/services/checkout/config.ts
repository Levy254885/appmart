import "server-only";
import { adminDb } from "@/lib/firebase/admin";
import { cached } from "@/lib/utils/cache";
import type { ShippingMethod } from "@/lib/shipping/select";

export interface PaymentConfig { currencies: string[]; methods: { card: boolean; mobile_money: boolean } }

/** Payments are off until an admin enables currencies and methods that the Paystack account actually supports. */
export async function getPaymentConfig(): Promise<PaymentConfig> {
  const d = (await adminDb().collection("settings").doc("payments").get()).data();
  return {
    currencies: Array.isArray(d?.currencies) ? d.currencies : [],
    methods: { card: Boolean(d?.methods?.card), mobile_money: Boolean(d?.methods?.mobile_money) },
  };
}

export const paymentsReady = (c: PaymentConfig) => Boolean(process.env.PAYSTACK_SECRET_KEY) && c.currencies.length > 0 && (c.methods.card || c.methods.mobile_money);

function toMethod(id: string, x: FirebaseFirestore.DocumentData): ShippingMethod {
  return { id, country: x.country, regions: x.regions ?? [], name: x.name, fee: Number(x.fee ?? 0), currency: x.currency, minDays: x.minDays ?? 0, maxDays: x.maxDays ?? 0, freeOver: x.freeOver, active: x.active !== false };
}

export async function loadShippingMethods(country: string): Promise<ShippingMethod[]> {
  const snap = await adminDb().collection("shipping_methods").where("country", "==", country.toUpperCase()).where("active", "==", true).get();
  return snap.docs.map((d) => toMethod(d.id, d.data()));
}

export async function listShippingCountries(): Promise<string[]> {
  const snap = await adminDb().collection("shipping_methods").where("active", "==", true).select("country").get();
  return Array.from(new Set(snap.docs.map((d) => String(d.get("country"))))).sort();
}

export async function listAllShippingMethods(): Promise<ShippingMethod[]> {
  return cached(["shipping-methods"], 60, async () => {
    const snap = await adminDb().collection("shipping_methods").limit(500).get();
    return snap.docs.map((d) => toMethod(d.id, d.data())).sort((a, b) => a.country.localeCompare(b.country) || a.fee - b.fee);
  });
}
