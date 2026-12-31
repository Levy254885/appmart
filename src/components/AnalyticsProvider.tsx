"use client";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { GA_ID, PIXEL_ID, analyticsEnabled, ensureInit, getConsent, onConsentChange, setConsent, type Consent } from "@/lib/analytics";
import { Button } from "@/components/ui/Button";

/** Loads GA4 / Meta Pixel only after the visitor accepts. Nothing is configured, nothing is shown. */
export function AnalyticsProvider() {
  const [consent, setLocal] = useState<Consent | "loading">("loading");
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => { setLocal(getConsent()); return onConsentChange(() => setLocal(getConsent())); }, []);
  useEffect(() => { if (consent === "granted") ensureInit(); }, [consent]);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (consent === "granted" && PIXEL_ID) (window as Window & { fbq?: (...a: unknown[]) => void }).fbq?.("track", "PageView");
  }, [pathname, consent]);

  if (!analyticsEnabled || consent === "loading") return null;
  return (
    <>
      {consent === "granted" && GA_ID && <Script src={`https://www.googletagmanager.com/gtag/js?id=${GA_ID}`} strategy="afterInteractive" />}
      {consent === "granted" && PIXEL_ID && <Script src="https://connect.facebook.net/en_US/fbevents.js" strategy="afterInteractive" />}
      {consent === null && (
        <div role="dialog" aria-label="Cookie preferences" className="fixed inset-x-0 bottom-16 z-50 mx-auto max-w-xl rounded-card border bg-white p-4 text-sm shadow-lg lg:bottom-4">
          <p>We would like to use analytics and advertising cookies to understand how the store is used and to measure our ads. Essential cookies for sign-in and your cart are always used.</p>
          <div className="mt-3 flex gap-2">
            <Button onClick={() => setConsent("granted")}>Accept</Button>
            <Button variant="outline" onClick={() => setConsent("denied")}>Decline</Button>
          </div>
        </div>
      )}
    </>
  );
}
