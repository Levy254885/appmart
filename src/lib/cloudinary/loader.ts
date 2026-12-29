// next/image custom loader: lets Cloudinary resize and pick the best format (AVIF/WebP) per device.
// Self-contained on purpose (also runs in the browser, and is unit-tested).
export function cloudinaryTransform(src: string, width: number): string {
  const m = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/.exec(src);
  if (!m) return src; // local files (placeholder) and anything else are served as-is
  return `${m[1]}f_auto,q_auto,c_limit,w_${Math.round(width)}/${m[2]}`;
}

export default function cloudinaryLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  return cloudinaryTransform(src, width);
}
