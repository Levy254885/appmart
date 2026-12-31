export function DailyBars({ title, values, start, end, total }: { title: string; values: number[]; start: string; end: string; total: string }) {
  const max = Math.max(0, ...values);
  const w = 600;
  const h = 100;
  const slot = w / Math.max(1, values.length);
  return (
    <figure className="rounded-card bg-white p-4">
      <figcaption className="mb-2 flex items-baseline justify-between text-sm"><span className="font-bold">{title}</span><span className="text-muted">{total}</span></figcaption>
      {max === 0 ? (
        <p className="py-8 text-center text-sm text-muted">No data in this period</p>
      ) : (
        <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={`${title}, ${total}, from ${start} to ${end}`} preserveAspectRatio="none" className="h-28 w-full">
          {values.map((v, i) => {
            const bar = (v / max) * h;
            return <rect key={i} x={i * slot + slot * 0.1} y={h - bar} width={slot * 0.8} height={bar} fill="#F47B20" />;
          })}
        </svg>
      )}
      <div className="mt-1 flex justify-between text-xs text-muted"><span>{start}</span><span>{end}</span></div>
    </figure>
  );
}
