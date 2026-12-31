"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RefreshCw, Star, Trash2 } from "lucide-react";
import type { ProductImage } from "@/types";
import { ACCEPTED, discardUpload, uploadImage, validateFile } from "@/lib/cloudinary/upload-client";
import { cn } from "@/lib/utils/cn";

interface Pending { key: string; name: string; preview: string; pct: number }

/**
 * Controlled image list. Newly uploaded files that are removed or replaced before saving are
 * deleted from Cloudinary immediately; already-saved images are cleaned up by the server on save.
 */
export function ImageUploader({
  images,
  onChange,
  folder,
  savedPublicIds,
  max = 10,
}: {
  images: ProductImage[];
  onChange: (next: ProductImage[]) => void;
  folder: "products" | "banners" | "categories";
  savedPublicIds: ReadonlySet<string>;
  max?: number;
}) {
  const input = useRef<HTMLInputElement>(null);
  const replaceIndex = useRef<number | null>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [errors, setErrors] = useState<string[]>([]);

  const normalize = (list: ProductImage[]): ProductImage[] => {
    const hasPrimary = list.some((i) => i.isPrimary);
    return list.map((img, i) => ({ ...img, order: i, isPrimary: hasPrimary ? img.isPrimary : i === 0 }));
  };
  const emit = (list: ProductImage[]) => onChange(normalize(list));

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return;
    const replacing = replaceIndex.current;
    replaceIndex.current = null;
    const picked = Array.from(files).slice(0, replacing !== null ? 1 : Math.max(0, max - images.length));
    const problems: string[] = [];
    const uploaded: ProductImage[] = [];

    await Promise.all(
      picked.map(async (file) => {
        const bad = validateFile(file);
        if (bad) return void problems.push(bad);
        const key = `${file.name}-${Math.random().toString(36).slice(2)}`;
        const preview = URL.createObjectURL(file);
        setPending((p) => [...p, { key, name: file.name, preview, pct: 0 }]);
        try {
          const res = await uploadImage(file, folder, (pct) => setPending((p) => p.map((x) => (x.key === key ? { ...x, pct } : x))));
          uploaded.push({ url: res.url, publicId: res.publicId, alt: "", isPrimary: false, order: 0 });
        } catch (e) {
          problems.push(`${file.name}: ${e instanceof Error ? e.message : "upload failed"}`);
        } finally {
          URL.revokeObjectURL(preview);
          setPending((p) => p.filter((x) => x.key !== key));
        }
      }),
    );

    setErrors(problems);
    if (uploaded.length === 0) return;
    if (replacing !== null && images[replacing]) {
      const old = images[replacing]!;
      if (!savedPublicIds.has(old.publicId)) void discardUpload(old.publicId);
      emit(images.map((img, i) => (i === replacing ? { ...uploaded[0]!, alt: old.alt, isPrimary: old.isPrimary } : img)));
    } else {
      emit([...images, ...uploaded]);
    }
  }

  function remove(i: number) {
    const img = images[i]!;
    if (!savedPublicIds.has(img.publicId)) void discardUpload(img.publicId);
    const rest = images.filter((_, idx) => idx !== i);
    emit(img.isPrimary ? rest.map((x) => ({ ...x, isPrimary: false })) : rest);
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j]!, next[i]!];
    emit(next);
  }

  const makePrimary = (i: number) => emit(images.map((img, idx) => ({ ...img, isPrimary: idx === i })));
  const setAlt = (i: number, alt: string) => emit(images.map((img, idx) => (idx === i ? { ...img, alt } : img)));
  const btn = "rounded p-1 hover:bg-surface disabled:opacity-30";

  return (
    <div>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {images.map((img, i) => (
          <li key={img.publicId} className={cn("rounded-card border p-2", img.isPrimary && "border-brand")}>
            <div className="relative aspect-square overflow-hidden rounded bg-surface">
              <Image src={img.url} alt={img.alt || ""} fill sizes="200px" className="object-cover" />
              {img.isPrimary && <span className="absolute left-1 top-1 rounded bg-brand px-1.5 text-[11px] font-semibold text-white">Primary</span>}
            </div>
            <input value={img.alt} onChange={(e) => setAlt(i, e.target.value)} maxLength={200} placeholder="Alt text" aria-label={`Alt text for image ${i + 1}`} className="mt-2 h-8 w-full rounded border px-2 text-xs" />
            <div className="mt-1 flex items-center justify-between">
              <button type="button" className={btn} onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier"><ArrowLeft className="h-4 w-4" /></button>
              <button type="button" className={btn} onClick={() => move(i, 1)} disabled={i === images.length - 1} aria-label="Move later"><ArrowRight className="h-4 w-4" /></button>
              <button type="button" className={btn} onClick={() => makePrimary(i)} disabled={img.isPrimary} aria-label="Make primary"><Star className="h-4 w-4" /></button>
              <button type="button" className={btn} onClick={() => { replaceIndex.current = i; input.current?.click(); }} aria-label="Replace image"><RefreshCw className="h-4 w-4" /></button>
              <button type="button" className={cn(btn, "text-danger")} onClick={() => remove(i)} aria-label="Delete image"><Trash2 className="h-4 w-4" /></button>
            </div>
          </li>
        ))}
        {pending.map((p) => (
          <li key={p.key} className="rounded-card border p-2" aria-busy>
            <div className="relative aspect-square overflow-hidden rounded bg-surface">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.preview} alt="" className="h-full w-full object-cover opacity-50" />
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Uploading ${p.name}`}>
              <div className="h-full bg-brand transition-all" style={{ width: `${p.pct}%` }} />
            </div>
            <p className="mt-1 truncate text-xs text-muted">{p.pct}% {p.name}</p>
          </li>
        ))}
      </ul>

      <input ref={input} type="file" accept={ACCEPTED.join(",")} multiple className="sr-only" onChange={(e) => { void handleFiles(e.target.files); e.target.value = ""; }} />
      {images.length < max && (
        <button type="button" onClick={() => { replaceIndex.current = null; input.current?.click(); }} className="mt-3 h-10 rounded-card border border-dashed px-4 text-sm font-semibold text-brand hover:bg-brand-light">
          Upload images
        </button>
      )}
      <p className="mt-1 text-xs text-muted">JPG, PNG or WebP, up to 8 MB each, {max} images max.</p>
      {errors.length > 0 && <ul role="alert" className="mt-2 text-sm text-danger">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
    </div>
  );
}
