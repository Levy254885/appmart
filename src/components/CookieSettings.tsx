"use client";
import { analyticsEnabled, setConsent } from "@/lib/analytics";

export function CookieSettings() {
  if (!analyticsEnabled) return null;
  return <button type="button" onClick={() => setConsent(null)} className="text-sm hover:text-brand">Cookie settings</button>;
}
