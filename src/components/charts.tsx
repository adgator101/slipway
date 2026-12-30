import type { Metrics } from "@/lib/types";
export function BarChart({ values, labels }: { values: { success: number; failed: number }[]; labels: string[] }) {
  const max = Math.max(1, ...values.map((item) => item.success + item.failed));
  return (
    <div>
      <div className="flex gap-4 text-xs text-mute">
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-sm bg-live" />
          Succeeded
        </span>
        <span className="flex items-center gap-1.5">
          <i className="size-2 rounded-sm bg-fail" />
          Failed
        </span>
      </div>
      <div className="flex h-36 items-end gap-1 sm:gap-1.5">
        {values.map((item, index) => {
          const total = item.success + item.failed;
          const height = total === 0 ? "0%" : `${Math.max((total / max) * 100, 4)}%`;
          const failShare = total === 0 ? 0 : (item.failed / total) * 100;
          return (
            <div
              key={labels[index]}
              title={`${labels[index]} · ${item.success} succeeded, ${item.failed} failed`}
              className="flex min-w-0 flex-1 flex-col items-center gap-2"
            >
              <div className="flex h-28 w-full items-end border-b border-line">
                <div className="relative w-full overflow-hidden rounded-sm bg-raised" style={{ height }}>
                  <div className="absolute inset-x-0 bottom-0 bg-live" style={{ height: `${100 - failShare}%` }} />
                  <div className="absolute inset-x-0 top-0 bg-fail" style={{ height: `${failShare}%` }} />
                </div>
              </div>
              <span className="sr-only">
                {labels[index]} · {item.success} succeeded, {item.failed} failed
              </span>
              <span aria-hidden="true" className="text-[11px] text-mute">
                {labels[index].slice(-2)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Sparkline({ points, color = "var(--brand)" }: { points: number[]; color?: string }) {
  if (points.length === 0) {
    return <div className="h-12 text-sm text-mute">No samples yet</div>;
  }
  if (points.length === 1) {
    return <p className="flex h-12 items-center text-sm text-mute">One sample · {Math.round(points[0])} ms</p>;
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
      <path d={d} fill="none" stroke={color} vectorEffect="non-scaling-stroke" strokeWidth="2" />
    </svg>
  );
}

export function StageBars({ rows }: { rows: { label: string; avgDurationMs: number }[] }) {
  const max = Math.max(1, ...rows.map((row) => row.avgDurationMs));
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <div key={row.label} className="grid grid-cols-[130px_1fr_64px] items-center gap-3">
          <span className="truncate text-sm text-mute">{row.label}</span>
          <div className="h-2 rounded-full bg-raised">
            <div
              className="h-full rounded-full bg-brand"
              style={{ width: `${(row.avgDurationMs / max) * 100}%` }}
            />
          </div>
          <span className="text-right text-sm text-text">
            {row.avgDurationMs ? `${Math.round(row.avgDurationMs)}ms` : "—"}
          </span>
        </div>
      ))}
    </div>
  );
}

export function ResponseTrend({ samples }: { samples: Metrics["healthLatency"] }) {
  const workshop = samples.flatMap(({ workshop }) => (workshop == null ? [] : [workshop]));
  const coursework = samples.flatMap(({ coursework }) => (coursework == null ? [] : [coursework]));
  return (
    <div className="mt-4 grid grid-cols-2 gap-5 border-t border-line pt-3">
      <div>
        <p className="text-sm text-mute">Workshop response</p>
        <Sparkline color="var(--live)" points={workshop} />
      </div>
      <div>
        <p className="text-sm text-mute">Coursework response</p>
        <Sparkline color="var(--info)" points={coursework} />
      </div>
    </div>
  );
}
