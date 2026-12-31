"use client";
import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";
import type { AnalyticsEvent } from "@/lib/analytics-events";

/** Fires one analytics event when it appears. track() itself enforces consent. */
export function TrackEvent({ event }: { event: AnalyticsEvent }) {
  const fired = useRef(false);
  useEffect(() => { if (!fired.current) { fired.current = true; track(event); } }, [event]);
  return null;
}
