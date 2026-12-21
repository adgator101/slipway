export function BarChart({
  values,
  labels,
}: {
  values: { success: number; failed: number }[];
  labels: string[];
}) {
  const max = Math.max(1, ...values.map((item) => item.success + item.failed));
  return (
    <div className="flex h-36 items-end gap-1.5">
      {values.map((item, index) => {
        const total = item.success + item.failed;
        const height = `${Math.max(total === 0 ? 4 : (total / max) * 100, 4)}%`;
        const failShare = total === 0 ? 0 : (item.failed / total) * 100;
        return (
          <div key={labels[index]} className="flex flex-1 flex-col items-center gap-2">
            <div className="flex h-28 w-full items-end">
              <div className="relative w-full overflow-hidden rounded-sm bg-raised" style={{ height }}>
                <div className="absolute inset-x-0 bottom-0 bg-live" style={{ height: `${100 - failShare}%` }} />
                <div className="absolute inset-x-0 top-0 bg-fail" style={{ height: `${failShare}%` }} />
              </div>
            </div>
            <span className="text-[11px] text-mute">{labels[index]}</span>
          </div>
        );
      })}
    </div>
  );
}

export function Sparkline({ points, color = "var(--brand)" }: { points: number[]; color?: string }) {
  if (points.length === 0) {
    return <div className="h-12 text-sm text-mute">No samples yet</div>;
  }
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(max - min, 1);
  const d = points
    .map((point, index) => {
      const x = (index / Math.max(points.length - 1, 1)) * 100;
      const y = 36 - ((point - min) / span) * 30;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 40" className="h-12 w-full" preserveAspectRatio="none">
      <path d={d} fill="none" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}

export function StageBars({
  rows,
}: {
  rows: { label: string; avgDurationMs: number }[];
}) {
  const max = Math.max(1, ...rows.map((row) => row.avgDurationMs));
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[130px_1fr_64px] items-center gap-3">
          <span className="truncate text-sm text-mute">{row.label}</span>
          <div className="h-2 rounded-full bg-raised">
            <div className="h-full rounded-full bg-brand" style={{ width: `${(row.avgDurationMs / max) * 100}%` }} />
          </div>
          <span className="text-right text-sm text-text">
            {row.avgDurationMs ? `${Math.round(row.avgDurationMs)}ms` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}
