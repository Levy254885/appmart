import { listCustomers } from "@/services/admin/customers";

export const metadata = { title: "Customers" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const all = await listCustomers();
  const term = q.trim().toLowerCase();
  const rows = term ? all.filter((c) => `${c.name} ${c.email}`.toLowerCase().includes(term)) : all;
  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold">Customers</h1>
      <form role="search"><input name="q" defaultValue={q} placeholder="Search name or email" aria-label="Search customers" className="h-10 w-64 rounded-card border bg-white px-3 text-sm" /></form>
      {rows.length === 0 ? <p className="rounded-card bg-white p-8 text-center text-sm text-muted">{all.length === 0 ? "No customers have registered yet." : "No matches."}</p> : (
        <div className="overflow-x-auto rounded-card bg-white">
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead className="border-b text-xs text-muted"><tr><th className="p-3 font-medium">Name</th><th className="p-3 font-medium">Email</th><th className="p-3 font-medium">Country</th><th className="p-3 font-medium">Role</th><th className="p-3 font-medium">Joined</th></tr></thead>
            <tbody>{rows.map((c) => (
              <tr key={c.uid} className="border-b last:border-0"><td className="p-3 font-medium">{c.name}</td><td className="p-3">{c.email}</td><td className="p-3">{c.country ?? "-"}</td><td className="p-3">{c.role}</td><td className="p-3 text-muted">{c.createdAt ? new Date(c.createdAt).toLocaleDateString() : "-"}</td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
      <p className="text-xs text-muted">Showing the 200 newest accounts. Roles are granted only with the set-role script, never from this screen. Order history per customer arrives with Phase 5.</p>
    </div>
  );
}
