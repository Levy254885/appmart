import { ImageResponse } from "next/og";
import { siteConfig } from "@/config/site";

export const alt = siteConfig.name;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Default social share image: brand name on the orange brand colour. Product pages use their own photo.
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "#F47B20", color: "#fff", fontFamily: "sans-serif" }}>
        <div style={{ fontSize: 96, fontWeight: 800 }}>{siteConfig.name}</div>
        <div style={{ fontSize: 40, marginTop: 16, opacity: 0.95 }}>{siteConfig.description}</div>
      </div>
    ),
    size,
  );
}
