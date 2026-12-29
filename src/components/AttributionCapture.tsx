"use client";
import { useEffect } from "react";
import { captureAttribution } from "@/lib/attribution";

export function AttributionCapture() {
  useEffect(() => { if (window.location.search) captureAttribution(window.location.search); }, []);
  return null;
}
