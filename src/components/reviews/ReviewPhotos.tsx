"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { ACCEPTED, discardUpload, uploadImage, validateFile } from "@/lib/cloudinary/upload-client";

export interface Photo { url: string; publicId: string }

export function ReviewPhotos({ photos, onChange }: { photos: Photo[]; onChange: (p: Photo[]) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const room = 3 - photos.length;
    const added: Photo[] = [];
    setError(null);
    setBusy(Math.min(files.length, room));
    await Promise.all(Array.from(files).slice(0, room).map(async (f) => {
      const bad = validateFile(f);
      if (bad) return void setError(bad);
      try { added.push(await uploadImage(f, "reviews", () => undefined, "/api/reviews/upload/sign")); } catch (e) { setError(e instanceof Error ? e.message : "Upload failed"); }
    }));
    setBusy(0);
    if (added.length) onChange([...photos, ...added]);
  }
  async function remove(p: Photo) {
    onChange(photos.filter((x) => x.publicId !== p.publicId));
    await fetch(`/api/reviews/upload?publicId=${encodeURIComponent(p.publicId)}`, { method: "DELETE" }).catch(() => undefined);
  }
  void discardUpload;

  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {photos.map((p) => (
          <li key={p.publicId} className="relative h-16 w-16 overflow-hidden rounded bg-surface">
            <Image src={p.url} alt="Your review photo" fill sizes="64px" className="object-cover" />
            <button type="button" aria-label="Remove photo" onClick={() => void remove(p)} className="absolute right-0.5 top-0.5 rounded bg-white/90 p-0.5 text-danger"><Trash2 className="h-3.5 w-3.5" /></button>
          </li>
        ))}
        {busy > 0 && <li className="flex h-16 w-16 items-center justify-center rounded bg-surface text-xs text-muted" aria-busy>Uploading…</li>}
      </ul>
      <input ref={input} type="file" accept={ACCEPTED.join(",")} multiple className="sr-only" onChange={(e) => { void pick(e.target.files); e.target.value = ""; }} />
      {photos.length < 3 && <button type="button" onClick={() => input.current?.click()} className="mt-1 text-sm font-semibold text-brand">Add photos ({photos.length}/3)</button>}
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
