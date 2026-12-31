"use client";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { AdminCategory } from "@/types/admin";
import type { ProductImage } from "@/types";
import { slugify } from "@/lib/utils/slug";
import { Button } from "@/components/ui/Button";
import { ImageUploader } from "@/components/admin/ImageUploader";

const input = "mt-1 h-10 w-full rounded-card border px-3 text-sm outline-none focus:ring-2 focus:ring-brand";
const empty = { name: "", slug: "", parentId: "", order: "0", active: true };

export function CategoryManager({ categories }: { categories: AdminCategory[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [f, setF] = useState(empty);
  const [image, setImage] = useState<ProductImage[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const slugTouched = useRef(false);
  const saved = useMemo(() => new Set(editing?.image ? [editing.image.publicId] : []), [editing]);
  const topLevel = categories.filter((c) => !c.parentId && c.id !== editing?.id);

  function start(c: AdminCategory | null) {
    setEditing(c);
    setError(null);
    slugTouched.current = Boolean(c);
    setF(c ? { name: c.name, slug: c.slug, parentId: c.parentId ?? "", order: String(c.order), active: c.active } : empty);
    setImage(c?.image ? [{ ...c.image, alt: c.name, isPrimary: true, order: 0 }] : []);
  }

  async function call(url: string, method: string, body?: unknown) {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    setBusy(false);
    if (res?.ok) { start(null); router.refresh(); return; }
    const data = (await res?.json().catch(() => ({}))) as { error?: string; issues?: Array<{ path: string; message: string }> } | undefined;
    setError(data?.issues?.map((i) => `${i.path}: ${i.message}`).join(" · ") ?? data?.error ?? "Network error. Nothing was saved.");
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = {
      name: f.name, slug: f.slug, parentId: f.parentId || undefined, order: Number(f.order || 0), active: f.active,
      image: image[0] ? { url: image[0].url, publicId: image[0].publicId } : undefined,
    };
    void call(editing ? `/api/admin/categories/${editing.id}` : "/api/admin/categories", editing ? "PUT" : "POST", body);
  }

  const parentName = (id?: string) => categories.find((c) => c.id === id)?.name;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="overflow-x-auto rounded-card bg-white">
        {categories.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">No categories yet. Add your first one.</p>
        ) : (
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Name</th><th className="p-3 font-medium">Parent</th><th className="p-3 font-medium">Order</th><th className="p-3 font-medium">Visible</th><th /></tr></thead>
            <tbody>
              {categories.map((c) => (
                <tr key={c.id} className="border-b last:border-0">
                  <td className="p-3 font-medium">{c.parentId ? "↳ " : ""}{c.name}<span className="block text-xs font-normal text-muted">/{c.slug}</span></td>
                  <td className="p-3">{parentName(c.parentId) ?? "-"}</td>
                  <td className="p-3">{c.order}</td>
                  <td className="p-3">{c.active ? "Yes" : "Hidden"}</td>
                  <td className="p-3 text-right">
                    <button type="button" className="font-semibold text-brand" onClick={() => start(c)}>Edit</button>
                    <button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${c.name}"?`)) void call(`/api/admin/categories/${c.id}`, "DELETE"); }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">{editing ? `Edit ${editing.name}` : "New category"}</h2>
        <label className="block text-sm"><span className="font-semibold">Name</span>
          <input className={input} value={f.name} required maxLength={80} onChange={(e) => { setF((s) => ({ ...s, name: e.target.value, slug: slugTouched.current ? s.slug : slugify(e.target.value) })); }} />
        </label>
        <label className="block text-sm"><span className="font-semibold">Slug</span>
          <input className={input} value={f.slug} required onChange={(e) => { slugTouched.current = true; setF((s) => ({ ...s, slug: e.target.value })); }} />
        </label>
        <label className="block text-sm"><span className="font-semibold">Parent</span>
          <select className={input} value={f.parentId} onChange={(e) => setF((s) => ({ ...s, parentId: e.target.value }))}>
            <option value="">None (top level)</option>
            {topLevel.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block text-sm"><span className="font-semibold">Display order</span>
          <input className={input} type="number" min={0} step={1} value={f.order} onChange={(e) => setF((s) => ({ ...s, order: e.target.value }))} />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF((s) => ({ ...s, active: e.target.checked }))} /> Visible in the store</label>
        <div><span className="text-sm font-semibold">Image</span>
          <div className="mt-1"><ImageUploader images={image} onChange={setImage} folder="categories" savedPublicIds={saved} max={1} /></div>
        </div>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit" disabled={busy}>{editing ? "Save changes" : "Add category"}</Button>
          {editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}
        </div>
      </form>
    </div>
  );
}
