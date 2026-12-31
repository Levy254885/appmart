import type { InputHTMLAttributes } from "react";

export function Field({ label, error, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; error?: string }) {
  return (
    <label className="block text-sm">
      <span className="font-semibold">{label}</span>
      <input {...props} aria-invalid={Boolean(error)} className="mt-1 h-10 w-full rounded-card border px-3 outline-none focus:ring-2 focus:ring-brand" />
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}
