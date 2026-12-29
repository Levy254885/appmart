"use client";
import { isGaId, isPixelId, toProviderCalls, type AnalyticsEvent } from "@/lib/analytics-events";

// NEXT_PUBLIC_* must be referenced statically so Next.js can inline them. IDs are validated before use.
const rawGa = process.env.NEXT_PUBLIC_GA_ID;
const rawPixel = process.env.NEXT_PUBLIC_META_PIXEL_ID;
export const GA_ID = isGaId(rawGa) ? rawGa : undefined;
export const PIXEL_ID = isPixelId(rawPixel) ? rawPixel : undefined;
export const analyticsEnabled = Boolean(GA_ID || PIXEL_ID);

export type Consent = "granted" | "denied" | null;
const KEY = "consent-v1";
const EVT = "consent-change";

export function getConsent(): Consent {
  try { const v = localStorage.getItem(KEY); return v === "granted" || v === "denied" ? v : null; } catch { return null; }
}
export function setConsent(v: Consent) {
  try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
  window.dispatchEvent(new Event(EVT));
}
export const onConsentChange = (cb: () => void) => { window.addEventListener(EVT, cb); return () => window.removeEventListener(EVT, cb); };

type W = Window & { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string }; _fbq?: unknown; __analyticsInit?: boolean };

/** Creates the queueing stubs (as the vendors' snippets do) so events fired before the scripts load are not lost. */
export function ensureInit() {
  const w = window as W;
  if (w.__analyticsInit) return;
  w.__analyticsInit = true;
  if (GA_ID) {
    w.dataLayer = w.dataLayer ?? [];
    w.gtag = function () { w.dataLayer!.push(arguments); }; // gtag.js requires `arguments`, not an array
    w.gtag("js", new Date());
    w.gtag("config", GA_ID);
  }
  if (PIXEL_ID) {
    if (!w.fbq) {
      const q: ((...a: unknown[]) => void) & { callMethod?: (...a: unknown[]) => void; queue?: unknown[]; loaded?: boolean; version?: string } = function (...a: unknown[]) { if (q.callMethod) q.callMethod(...a); else q.queue!.push(a); };
      q.queue = []; q.loaded = true; q.version = "2.0";
      w.fbq = q; w._fbq = q;
    }
    w.fbq("init", PIXEL_ID);
    w.fbq("track", "PageView");
  }
}

/** Sends nothing unless the visitor accepted analytics and an ID is configured. */
export function track(e: AnalyticsEvent) {
  if (!analyticsEnabled || getConsent() !== "granted") return;
  if (e.type === "purchase") {
    // A reloaded confirmation page must not count the same sale twice.
    try { const k = `purchase-sent:${e.transactionId}`; if (localStorage.getItem(k)) return; localStorage.setItem(k, "1"); } catch { /* ignore */ }
  }
  ensureInit();
  const w = window as W;
  const c = toProviderCalls(e);
  if (GA_ID) w.gtag?.("event", c.ga[0], c.ga[1]);
  if (PIXEL_ID) w.fbq?.("track", ...c.fb);
}
