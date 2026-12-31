import "server-only";
import { ApiError } from "@/lib/utils/errors";

const BASE = "https://api.paystack.co";

export const paystackSecret = () => {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new ApiError(503, "Payments are not configured yet.");
  return key;
};

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${paystackSecret()}`, "Content-Type": "application/json", ...init.headers },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(502, "Could not reach the payment provider. Try again.");
  }
  const json = (await res.json().catch(() => null)) as { status?: boolean; message?: string; data?: T } | null;
  if (!res.ok || !json?.status || json.data === undefined) {
    console.error("[paystack]", path, res.status, json?.message);
    throw new ApiError(502, json?.message ? `Payment provider: ${json.message}` : "The payment provider rejected the request.");
  }
  return json.data;
}

export interface PaystackTransaction {
  id: number;
  status: string; // success | failed | abandoned | ongoing | pending | reversed | queued
  reference: string;
  amount: number; // minor units
  currency: string;
  channel?: string;
  paid_at?: string;
  gateway_response?: string;
}

export const initializeTransaction = (p: {
  email: string; amountMinor: number; currency: string; reference: string; callbackUrl: string; channels: string[]; metadata: Record<string, unknown>;
}) =>
  call<{ authorization_url: string; access_code: string; reference: string }>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({ email: p.email, amount: p.amountMinor, currency: p.currency, reference: p.reference, callback_url: p.callbackUrl, channels: p.channels, metadata: p.metadata }),
  });

export const verifyTransaction = (reference: string) => call<PaystackTransaction>(`/transaction/verify/${encodeURIComponent(reference)}`);

export const createRefund = (p: { transaction: string; amountMinor: number; note: string }) =>
  call<{ id?: number; status?: string; amount?: number }>("/refund", {
    method: "POST",
    body: JSON.stringify({ transaction: p.transaction, amount: p.amountMinor, merchant_note: p.note }),
  });
