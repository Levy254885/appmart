"use client";
import { useState } from "react";
import type { PublicSettings } from "@/types/admin";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

export function SettingsForm({ settings }: { settings: PublicSettings }) {
  const crud = useCrud("/api/admin/settings");
  const [ann, setAnn] = useState<string[]>(settings.announcements.length ? settings.announcements : [""]);
  const [b, setB] = useState({ name: "", registeredName: "", supportEmail: "", supportPhone: "", whatsapp: "", address: "", ...settings.business });
  const [reviewPhotos, setReviewPhotos] = useState(settings.reviewPhotos);
  const [saved, setSaved] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    const ok = await crud.put({ announcements: ann.map((a) => a.trim()).filter(Boolean), reviewPhotos, business: b });
    setSaved(ok);
  }
  const biz = (k: keyof typeof b, label: string, type = "text") => (
    <label className="block text-sm"><span className="font-semibold">{label}</span><input type={type} className={fieldClass} value={b[k] ?? ""} onChange={(e) => { setSaved(false); setB((s) => ({ ...s, [k]: e.target.value })); }} /></label>
  );

  return (
    <form onSubmit={submit} className="max-w-2xl space-y-4">
      <section className="space-y-2 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">Announcement bar</h2>
        <p className="text-xs text-muted">Up to 5 short messages shown above the header (shipping info, promotions, support).</p>
        {ann.map((a, i) => (
          <input key={i} aria-label={`Announcement ${i + 1}`} className={fieldClass} value={a} maxLength={140} onChange={(e) => { setSaved(false); setAnn((x) => x.map((v, idx) => (idx === i ? e.target.value : v))); }} />
        ))}
        {ann.length < 5 && <button type="button" className="text-sm font-semibold text-brand" onClick={() => setAnn((x) => [...x, ""])}>Add message</button>}
      </section>
      <section className="space-y-2 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">Reviews</h2>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={reviewPhotos} onChange={(e) => { setSaved(false); setReviewPhotos(e.target.checked); }} /> Let customers attach up to 3 photos to reviews (photos are checked in moderation)</label>
      </section>
      <section className="space-y-3 rounded-card bg-white p-4">
        <h2 className="text-sm font-bold">Business information</h2>
        <p className="text-xs text-muted">Shown in the footer and on legal pages. Enter only details that are true and verifiable. Nothing is invented for you.</p>
        {biz("name", "Store name")}
        {biz("registeredName", "Registered company name (if any)")}
        {biz("supportEmail", "Support email", "email")}
        {biz("supportPhone", "Support phone", "tel")}
        {biz("whatsapp", "WhatsApp number", "tel")}
        {biz("address", "Business address")}
      </section>
      {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
      {saved && <p role="status" className="text-sm text-success">Settings saved.</p>}
      <Button type="submit" disabled={crud.busy}>Save settings</Button>
    </form>
  );
}
