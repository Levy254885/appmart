"use client";
import { useState } from "react";
import type { AdminPromotion } from "@/services/admin/promotions";
import type { AdminCategory } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, fromLocalInput, toLocalInput, useCrud } from "@/lib/admin/use-crud";

export function PromotionManager({ promotions, categories }: { promotions: AdminPromotion[]; categories: AdminCategory[] }) {
  const crud = useCrud("/api/admin/promotions");
  const [editing, setEditing] = useState<AdminPromotion | null>(null);
  const [name, setName] = useState("");
  const [percent, setPercent] = useState("10");
  const [ids, setIds] = useState<string[]>([]);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [active, setActive] = useState(true);
  const nameOf = new Map(categories.map((c) => [c.id, c.parentId ? `${categories.find((x) => x.id === c.parentId)?.name ?? ""} / ${c.name}` : c.name]));

  function start(p: AdminPromotion | null) {
    setEditing(p); crud.setError(null);
    setName(p?.name ?? ""); setPercent(String(p?.percent ?? 10)); setIds(p?.categoryIds ?? []); setStartsAt(toLocalInput(p?.startsAt)); setEndsAt(toLocalInput(p?.endsAt)); setActive(p?.active ?? true);
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (await crud.save(editing?.id, { name, percent: Number(percent), categoryIds: ids, startsAt: fromLocalInput(startsAt), endsAt: fromLocalInput(endsAt), active })) start(null);
  }
  const toggle = (id: string) => setIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <section className="grid gap-4 lg:grid-cols-[1fr_360px]">
      <div className="rounded-card bg-white p-4 text-sm">
        <h2 className="mb-2 font-bold">Category promotions</h2>
        {promotions.length === 0 ? <p className="text-muted">No category promotions yet.</p> : (
          <ul className="divide-y">{promotions.map((p) => (
            <li key={p.id} className="flex items-start justify-between gap-3 py-2">
              <span><b>{p.name}</b> · {p.percent}% off<span className="block text-xs text-muted">{p.categoryIds.map((i) => nameOf.get(i) ?? i).join(", ")} · {p.active ? (p.endsAt && new Date(p.endsAt) < new Date() ? "ended" : "live") : "off"}</span></span>
              <span className="whitespace-nowrap"><button type="button" className="font-semibold text-brand" onClick={() => start(p)}>Edit</button><button type="button" className="ml-3 text-danger" onClick={() => { if (window.confirm(`Delete "${p.name}"?`)) void crud.remove(p.id); }}>Delete</button></span>
            </li>))}</ul>
        )}
        <p className="mt-3 text-xs text-muted">Shoppers automatically get the lowest of: the normal price, a flash-sale price, or the best category promotion. Promotions never stack.</p>
      </div>
      <form onSubmit={submit} className="h-fit space-y-3 rounded-card bg-white p-4 text-sm">
        <h3 className="font-bold">{editing ? "Edit promotion" : "New category promotion"}</h3>
        <label className="block"><span className="font-semibold">Name</span><input className={fieldClass} value={name} required maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
        <label className="block"><span className="font-semibold">Percent off (1-90)</span><input className={fieldClass} type="number" min={1} max={90} value={percent} onChange={(e) => setPercent(e.target.value)} /></label>
        <fieldset><legend className="font-semibold">Categories</legend>
          <ul className="mt-1 max-h-40 space-y-1 overflow-y-auto rounded-card border p-2">{categories.map((c) => <li key={c.id}><label className="flex items-center gap-2"><input type="checkbox" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} />{nameOf.get(c.id)}</label></li>)}</ul></fieldset>
        <div className="grid grid-cols-2 gap-3">
          <label className="block"><span className="font-semibold">Starts</span><input type="datetime-local" className={fieldClass} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} /></label>
          <label className="block"><span className="font-semibold">Ends</span><input type="datetime-local" className={fieldClass} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} /></label>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} /> Active</label>
        {crud.error && <p role="alert" className="text-danger">{crud.error}</p>}
        <div className="flex gap-2"><Button type="submit" disabled={crud.busy || ids.length === 0}>{editing ? "Save" : "Create promotion"}</Button>{editing && <Button type="button" variant="ghost" onClick={() => start(null)}>Cancel</Button>}</div>
      </form>
    </section>
  );
}
