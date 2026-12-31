"use client";
import { useState } from "react";

export function CopyText({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all rounded bg-surface px-2 py-1.5 text-xs">{text}</code>
      <button type="button" className="shrink-0 rounded-card border px-3 py-1.5 text-sm font-semibold" onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); } catch { /* clipboard blocked */ } }}>{done ? "Copied" : "Copy"}</button>
    </div>
  );
}
