import Link from "next/link";
import { runChecks } from "@/services/health";

export const metadata = { title: "System check" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const { checks, recent } = await runChecks();
  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-lg font-bold">System check</h1>
      <p className="text-sm text-muted">Live checks of your database and settings. If something you added is not showing in the store, start here.</p>
      <ul className="space-y-2">
        {checks.map((c) => (
          <li key={c.name} className="rounded-card bg-white p-3 text-sm">
            <div className="flex items-center justify-between gap-3"><b>{c.name}</b><span className={`rounded px-2 py-0.5 text-xs font-semibold ${c.ok ? "bg-success/10 text-success" : "bg-danger/10 text-danger"}`}>{c.ok ? "OK" : "Needs attention"}</span></div>
            <p className="mt-1 text-muted">{c.detail}</p>
            {c.fix && (c.fix.startsWith("https://") ? <a href={c.fix} target="_blank" rel="noreferrer" className="mt-1 inline-block font-semibold text-brand hover:underline">Open Firebase to create the index</a> : <p className="mt-1 font-medium">{c.fix}</p>)}
          </li>
        ))}
      </ul>
      <section className="rounded-card bg-white p-4 text-sm">
        <h2 className="mb-2 font-bold">Your latest products</h2>
        {recent.length === 0 ? <p className="text-muted">No products yet.</p> : <ul className="space-y-1">{recent.map((p) => <li key={p.id} className="flex justify-between gap-3"><Link href={`/admin/products/${p.id}`} className="hover:text-brand">{p.name}</Link><span className={p.why === "visible in the store" ? "text-success" : "text-danger"}>{p.why}</span></li>)}</ul>}
      </section>
    </div>
  );
}
