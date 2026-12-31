"use client";
import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

const pad = (n: number) => String(n).padStart(2, "0");

export function Countdown({ endsAt }: { endsAt: string }) {
  const end = new Date(endsAt).getTime();
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, end - Date.now()));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [end]);

  if (left === null) return <span className="h-5 w-24" />;
  if (left === 0) return <span className="text-sm font-semibold">Ended</span>;
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  return (
    <span className="flex items-center gap-1.5 text-sm font-semibold tabular-nums" aria-label="Time left">
      <Clock className="h-4 w-4" />
      {d > 0 && `${d}d `}{pad(h)}h : {pad(Math.floor((s % 3600) / 60))}m : {pad(s % 60)}s
    </span>
  );
}
