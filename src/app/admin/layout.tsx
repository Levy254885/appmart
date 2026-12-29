import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { requireAdmin } from "@/lib/auth/server";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

// Authorization is enforced here on the server on every request. Admin role comes from
// a Firebase custom claim (see scripts/set-role.ts), never from a user-editable field.
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-surface md:flex">
      <AdminSidebar />
      <main className="min-w-0 flex-1 p-4 md:p-6">{children}</main>
    </div>
  );
}
