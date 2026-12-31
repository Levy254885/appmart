"use client";

export const MAX_BYTES = 8 * 1024 * 1024;
export const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export function validateFile(file: File): string | null {
  if (!ACCEPTED.includes(file.type)) return `${file.name}: use a JPG, PNG or WebP image.`;
  if (file.size > MAX_BYTES) return `${file.name}: larger than 8 MB.`;
  return null;
}

/** Signed direct upload to Cloudinary with progress. The API secret never reaches the browser. */
export async function uploadImage(
  file: File,
  folder: "products" | "banners" | "categories" | "reviews",
  onProgress: (pct: number) => void,
  signUrl = "/api/admin/uploads/sign",
): Promise<{ url: string; publicId: string }> {
  const signRes = await fetch(signUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ folder }),
  });
  if (!signRes.ok) throw new Error("Not allowed to upload");
  const s = (await signRes.json()) as { signature: string; timestamp: number; folder: string; allowedFormats: string; apiKey: string; cloudName: string };

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", s.apiKey);
  form.append("timestamp", String(s.timestamp));
  form.append("signature", s.signature);
  form.append("folder", s.folder);
  form.append("allowed_formats", s.allowedFormats);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText) as { secure_url?: string; public_id?: string; error?: { message: string } };
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url && data.public_id) resolve({ url: data.secure_url, publicId: data.public_id });
        else reject(new Error(data.error?.message ?? "Upload failed"));
      } catch {
        reject(new Error("Upload failed"));
      }
    };
    xhr.onerror = () => reject(new Error("Network error during upload"));
    xhr.send(form);
  });
}

export async function discardUpload(publicId: string): Promise<void> {
  await fetch(`/api/admin/uploads?publicId=${encodeURIComponent(publicId)}`, { method: "DELETE" }).catch(() => undefined);
}
