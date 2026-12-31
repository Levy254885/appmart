"use client";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { useCrud } from "@/lib/admin/use-crud";

export function SeedCategories() {
  const crud = useCrud("/api/admin/categories/defaults");
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3 text-sm">
      <Button type="button" variant="outline" disabled={crud.busy} onClick={async () => { setMsg(null); if (await crud.request("/api/admin/categories/defaults", "POST")) setMsg("Standard categories added."); }}>Add standard categories</Button>
      <span className="text-muted">Adds about 30 main categories with their subcategories for a store that sells everything. Nothing you already have is changed.</span>
      {msg && <span role="status" className="text-success">{msg}</span>}
      {crud.error && <span role="alert" className="text-danger">{crud.error}</span>}
    </div>
  );
}
