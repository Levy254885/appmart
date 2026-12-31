"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

export const fieldClass = "mt-1 h-10 w-full rounded-card border px-3 text-sm outline-none focus:ring-2 focus:ring-brand";

interface ApiFail { error?: string; issues?: Array<{ path: string; message: string }> }

/** Shared save/delete plumbing for admin managers. Resolves true on success. */
export function useCrud(base: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(url: string, method: string, body?: unknown): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      router.refresh();
      return true;
    }
    const data = (await res?.json().catch(() => ({}))) as ApiFail | undefined;
    setError(data?.issues?.length ? data.issues.map((i) => `${i.path}: ${i.message}`).join(" · ") : (data?.error ?? "Network error. Nothing was saved."));
    return false;
  }

  return {
    busy, error, setError,
    save: (id: string | undefined, body: unknown) => run(id ? `${base}/${encodeURIComponent(id)}` : base, id ? "PUT" : "POST", body),
    request: run,
    put: (body: unknown) => run(base, "PUT", body),
    remove: (id: string) => run(`${base}/${encodeURIComponent(id)}`, "DELETE"),
  };
}

export const toLocalInput = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
export const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : undefined);
