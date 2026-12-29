"use client";
import { useCrud } from "@/lib/admin/use-crud";
import type { ReviewView } from "@/services/reviews";

export function ReviewModeration({ review: r }: { review: ReviewView }) {
  const crud = useCrud("/api/admin/reviews");
  const set = (status: string) => crud.request(`/api/admin/reviews/${r.id}`, "PATCH", { status });
  return (
    <li className="rounded-card bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span><b>{"★".repeat(r.rating)}<span className="text-muted">{"★".repeat(5 - r.rating)}</span></b> {r.title && <b>{r.title}</b>}</span>
        <span className="text-xs text-muted">{r.userName} · verified purchase · {r.createdAt ? new Date(r.createdAt).toLocaleDateString() : ""}</span>
      </div>
      <p className="mt-1 text-xs text-muted">{r.productName}</p>
      <p className="mt-2 whitespace-pre-line">{r.body}</p>
      {r.images.length > 0 && <ul className="mt-2 flex gap-2">{r.images.map((im) => <li key={im.publicId}><a href={im.url} target="_blank" rel="noreferrer"><img src={im.url} alt="Customer photo" className="h-20 w-20 rounded object-cover" /></a></li>)}</ul>}
      {crud.error && <p role="alert" className="mt-1 text-danger">{crud.error}</p>}
      <div className="mt-3 flex gap-2">
        {r.status !== "approved" && <button type="button" disabled={crud.busy} className="rounded-card bg-brand px-3 py-1.5 font-semibold text-white disabled:opacity-50" onClick={() => void set("approved")}>Approve</button>}
        {r.status !== "rejected" && <button type="button" disabled={crud.busy} className="rounded-card border px-3 py-1.5 font-semibold text-danger disabled:opacity-50" onClick={() => void set("rejected")}>Reject</button>}
      </div>
    </li>
  );
}
