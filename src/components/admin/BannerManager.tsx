"use client";
import Image from "next/image";
import { useMemo, useState } from "react";
import type { AdminBanner } from "@/types/admin";
import type { ProductImage } from "@/types";
import { Button } from "@/components/ui/Button";
import { ImageUploader } from "@/components/admin/ImageUploader";
import { fieldClass, fromLocalInput, toLocalInput, useCrud } from "@/lib/admin/use-crud";

const blank = { title: "", subtitle: "", href: "/deals", order: "0", active: true, startsAt: "", endsAt: "" };
const asImg = (r?: { url: string; publicId: string }): ProductImage[] => (r ? [{ ...r, alt: "", isPrimary: true, order: 0 }] : []);

export function BannerManager({ banners }: { banners: AdminBanner[] }) {
  const crud = useCrud("/api/admin/banners");
  const [editing, setEditing] = useState<AdminBanner | null>(null);
  const [f, setF] = useState(blank);
  const [desktop, setDesktop] = useState<ProductImage[]>([]);
  const [mobile, setMobile] = useState<ProductImage[]>([]);
  const saved = useMemo(() => new Set([editing?.desktop.publicId, editing?.mobile?.publicId].filter((x): x is string => Boolean(x))), [editing]);

  function start(b: AdminBanner | null) {
    setEditing(b);
    crud.setError(null);
    setF(b ? { title: b.title, subtitle: b.subtitle ?? "", href: b.href, order: String(b.order), active: b.active, startsAt: toLocalInput(b.startsAt), endsAt: toLocalInput(b.endsAt) } : blank);
    setDesktop(asImg(b?.desktop));
    setMobile(asImg(b?.mobile));
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const ok = await crud.save(editing?.id, {
      title: f.title, subtitle: f.subtitle || undefined, href: f.href, order: Number(f.order || 0), active: f.active,
      desktop: desktop[0] ? { url: desktop[0].url, publicId: desktop[0].publicId } : undefined,
      mobile: mobile[0] ? { url: mobile[0].url, publicId: mobile[0].publicId } : undefined,
      startsAt: fromLocalInput(f.startsAt), endsAt: fromLocalInput(f.endsAt),
    });
    if (ok) start(null);
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
      <ul className="space-y-3">
        {banners.length === 0 && <li className="rounded-card bg-white p-8 text-center text-sm text-muted">No banners yet.</li>}
        {banners.map((b) => (
          <li key={b.id} className="rounded-card bg-white p-3">
            <div className="relative aspect-[3/1] overflow-hidden rounded bg-surface"><Image src={b.desktop.url} alt={b.title} fill sizes="600px" className="object-cover" /></div>
            <div className="mt-2 flex items-start justify-between gap-2 text-sm">
              <div><p className="font-semibold">{b.title}</p><p className="text-xs text-muted">{b.href} · order {b.order} · {b.active ? "live" : "hidden"}{b.mobile ? " · mobile image" : " · no mobile image"}</p></div>
              <div className="whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(b)}>Edit</button>
                <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${b.title}"?`)) void crud.remove(b.id); }}>Delete</button></div>
            </div>
          </li>
        ))}
      </ul>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? "Edit banner" : "New banner"}</h2>
        <label className="block text-sm"><span className="font-semibold">Headline</span><input className={fieldClass} value={f.title} required maxLength={120} onChange={(e) => setF((s) => ({ ...s, title: e.target.value }))} /></label>
        <label className="block text-sm"><span className="font-semibold">Subtitle</span><input className={fieldClass} value={f.subtitle} maxLength={200} onChange={(e) => setF((s) => ({ ...s, subtitle: e.target.value }))} /></label>
        <label className="block text-sm"><span className="font-semibold">Link</span><input className={fieldClass} value={f.href} required onChange={(e) => setF((s) => ({ ...s, href: e.target.value }))} /></label>
        <div><span className="text-sm font-semibold">Desktop image</span><p className="text-xs text-muted">Wide, about 3:1 (e.g. 1800x600).</p><ImageUploader images={desktop} onChange={setDesktop} folder="banners" savedPublicIds={saved} max={1} /></div>
        <div><span className="text-sm font-semibold">Mobile image (optional)</span><p className="text-xs text-muted">About 16:9 (e.g. 1200x675). Falls back to the desktop image.</p><ImageUploader images={mobile} onChange={setMobile} folder="banners" savedPublicIds={saved} max={1} /></div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm"><span className="font-semibold">Starts</span><input type="datetime-local" className={fieldClass} value={f.startsAt} onChange={(e) => setF((s) => ({ ...s, startsAt: e.target.value }))} /></label>
          <label className="block text-sm"><span className="font-semibold">Ends</span><input type="datetime-local" className={fieldClass} value={f.endsAt} onChange={(e) => setF((s) => ({ ...s, endsAt: e.target.value }))} /></label>
        </div>
        <label className="block text-sm"><span className="font-semibold">Display order</span><input type="number" min={0} className={fieldClass} value={f.order} onChange={(e) => setF((s) => ({ ...s, order: e.target.value }))} /></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF((s) => ({ ...s, active: e.target.checked }))} /> Active</label>
        {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy}>{editing ? "Save changes" : "Add banner"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </div>
  );
}
