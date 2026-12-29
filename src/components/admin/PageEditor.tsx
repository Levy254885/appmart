"use client";
import { useState } from "react";
import { PAGE_TEMPLATES } from "@/config/pages";
import { Button } from "@/components/ui/Button";
import { fieldClass, useCrud } from "@/lib/admin/use-crud";

export function PageEditor({ slug, defTitle, initial }: { slug: string; defTitle: string; initial: { title: string; body: string; published: boolean } | null }) {
  const crud = useCrud(`/api/admin/pages/${slug}`);
  const [title, setTitle] = useState(initial?.title || defTitle);
  const [body, setBody] = useState(initial?.body ?? "");
  const [published, setPublished] = useState(initial?.published ?? false);
  const [saved, setSaved] = useState(false);
  const template = PAGE_TEMPLATES[slug];
  const hasPlaceholders = body.includes("[") && /\[[^\]]+\]/.test(body);

  return (
    <form key={slug} className="max-w-3xl space-y-3 rounded-card bg-white p-4" onSubmit={async (e) => { e.preventDefault(); setSaved(await crud.put({ title, body, published })); }}>
      <label className="block text-sm"><span className="font-semibold">Page title</span><input className={fieldClass} value={title} required maxLength={100} onChange={(e) => { setSaved(false); setTitle(e.target.value); }} /></label>
      <label className="block text-sm"><span className="font-semibold">Text</span>
        <textarea className={`${fieldClass} h-72 py-2 font-mono`} value={body} maxLength={20000} onChange={(e) => { setSaved(false); setBody(e.target.value); }} />
        <span className="mt-1 block text-xs text-muted">Format: <code>## Heading</code> on its own line, <code>- item</code> for lists, a blank line between paragraphs. No HTML.</span></label>
      {template && !body.trim() && <Button type="button" variant="outline" onClick={() => setBody(template)}>Insert starter text</Button>}
      {hasPlaceholders && <p role="alert" className="text-sm text-danger">This text still has [bracketed placeholders]. Replace them with your real details before publishing.</p>}
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={published} onChange={(e) => { setSaved(false); setPublished(e.target.checked); }} /> Published</label>
      {crud.error && <p role="alert" className="text-sm text-danger">{crud.error}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved.</p>}
      <Button type="submit" disabled={crud.busy}>Save page</Button>
    </form>
  );
}
