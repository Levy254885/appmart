"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ReviewPhotos, type Photo } from "@/components/reviews/ReviewPhotos";

export function ReviewForm({ orderId, itemIndex, itemName, photosEnabled = false }: { orderId: string; itemIndex: number; itemName: string; photosEnabled?: boolean }) {
  const router = useRouter();
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setError("Choose a star rating.");
    setBusy(true);
    setError(null);
    const res = await fetch("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId, itemIndex, rating, title: title || undefined, body, images: photos }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return router.refresh();
    const d = await res?.json().catch(() => null);
    setError(d?.issues?.map((i: { message: string }) => i.message).join(" ") ?? d?.error ?? "Network error. Try again.");
  }

  return (
    <form onSubmit={submit} className="space-y-2 text-sm">
      <p className="font-medium">{itemName}</p>
      <div role="radiogroup" aria-label="Rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => setRating(n)} className={`text-2xl leading-none ${n <= rating ? "text-brand" : "text-muted/40"}`}>★</button>
        ))}
      </div>
      <input aria-label="Review title" value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} placeholder="Title (optional)" className="h-9 w-full rounded-card border px-2" />
      <textarea aria-label="Your review" value={body} required minLength={10} maxLength={2000} onChange={(e) => setBody(e.target.value)} placeholder="What did you think of it?" className="h-24 w-full rounded-card border p-2" />
      {photosEnabled && <ReviewPhotos photos={photos} onChange={setPhotos} />}
      {error && <p role="alert" className="text-danger">{error}</p>}
      <Button type="submit" disabled={busy}>Submit review</Button>
      <p className="text-xs text-muted">Reviews are checked before they appear.</p>
    </form>
  );
}
