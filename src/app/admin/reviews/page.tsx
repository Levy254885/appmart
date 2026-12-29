import Link from "next/link";
import { ReviewModeration } from "@/components/admin/ReviewModeration";
import { listReviews } from "@/services/reviews";

export const metadata = { title: "Reviews" };
const TABS = ["pending", "approved", "rejected"];

export default async function Page({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const status = TABS.includes((await searchParams).status ?? "") ? (await searchParams).status! : "pending";
  const reviews = await listReviews(status);
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Review moderation</h1>
      <div className="flex gap-2">{TABS.map((t) => <Link key={t} href={`/admin/reviews?status=${t}`} className={`rounded-full px-3 py-1.5 text-sm capitalize ${t === status ? "bg-brand text-white" : "bg-white"}`}>{t}</Link>)}</div>
      {reviews.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">No {status} reviews.</p> : <ul className="space-y-2">{reviews.map((r) => <ReviewModeration key={r.id} review={r} />)}</ul>}
      <p className="text-xs text-muted">Only customers with a delivered order can review, so every review here is a verified purchase. Approved reviews update the product rating immediately. Review photos are not enabled.</p>
    </div>
  );
}
