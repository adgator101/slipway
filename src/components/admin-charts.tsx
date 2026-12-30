"use client";

import { useMemo, useState } from "react";

export type ChartSeries = {
  key: string;
  label: string;
  color: string;
  values: number[];
};

function niceMax(value: number): number {
  if (value <= 4) {
    return 4;
  }
  const magnitude = 10 ** Math.floor(Math.log10(value));
  return Math.ceil(value / magnitude) * magnitude;
}

function Legend({
  series,
  hidden,
  onToggle,
}: {
  series: ChartSeries[];
  hidden: Record<string, boolean>;
  onToggle: (key: string) => void;
}) {
  return (
    <div className="mb-3 flex flex-wrap gap-2">
      {series.map((item) => {
        const off = Boolean(hidden[item.key]);
        return (
          <button
            key={item.key}
            type="button"
            aria-pressed={!off}
            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs ${
              off ? "border-line text-mute" : "border-line bg-raised text-text"
            }`}
            onClick={() => onToggle(item.key)}
          >
            <span className="size-2 rounded-full" style={{ background: off ? "var(--line)" : item.color }} />
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

function Tooltip({
  label,
  series,
  index,
}: {
  label: string;
  series: ChartSeries[];
  index: number;
}) {
  return (
    <div className="pointer-events-none absolute top-3 right-3 min-w-40 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-[var(--shadow)]">
      <div className="font-semibold">{label}</div>
      {series.map((item) => (
        <div key={item.key} className="mt-1 flex items-center justify-between gap-6">
          <span className="flex items-center gap-1.5 text-mute">
            <span className="size-2 rounded-full" style={{ background: item.color }} />
            {item.label}
          </span>
          <span>{item.values[index] ?? 0}</span>
        </div>
      ))}
    </div>
  );
}

export function InteractiveBars({
  labels,
  series,
  height = 280,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
}) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const active = pinned ?? hover;
  const visible = series.filter((item) => !hidden[item.key]);
  const max = niceMax(Math.max(1, ...visible.flatMap((item) => item.values)));
  const width = 760;
  const pad = { top: 18, right: 14, bottom: 30, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const groupW = innerW / Math.max(labels.length, 1);
  const barW = Math.max(4, Math.min(16, (groupW - 10) / Math.max(visible.length, 1)));
  const ticks = useMemo(() => [0, 0.5, 1].map((part) => Math.round(max * part)), [max]);

  function move(delta: number) {
    setPinned((current) => {
      const start = current ?? hover ?? 0;
      return Math.min(labels.length - 1, Math.max(0, start + delta));
    });
  }

  return (
    <div>
      <Legend
        series={series}
        hidden={hidden}
        onToggle={(key) => setHidden((current) => ({ ...current, [key]: !current[key] }))}
      />
      <div
        className="relative outline-none"
        tabIndex={0}
        role="application"
        aria-label="Interactive bar chart. Use arrow keys to inspect values."
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            move(1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            move(-1);
          }
          if (event.key === "Escape") {
            setPinned(null);
          }
        }}
        onMouseLeave={() => setHover(null)}
      >
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[280px] w-full" role="img">
          {ticks.map((tick) => {
            const y = pad.top + innerH - (tick / max) * innerH;
            return (
              <g key={tick}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="var(--line)" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--mute)" fontSize="11">
                  {tick}
                </text>
              </g>
            );
          })}
          {labels.map((label, index) => {
            const x = pad.left + index * groupW;
            const selected = active === index;
            return (
              <g key={`${label}-${index}`}>
                <rect
                  x={x}
                  y={pad.top}
                  width={groupW}
                  height={innerH}
                  fill={selected ? "color-mix(in srgb, var(--brand) 12%, transparent)" : "transparent"}
                  onMouseEnter={() => setHover(index)}
                  onClick={() => setPinned((current) => (current === index ? null : index))}
                />
                {visible.map((item, seriesIndex) => {
                  const value = item.values[index] ?? 0;
                  const h = (value / max) * innerH;
                  const bx =
                    x +
                    (groupW - visible.length * barW - (visible.length - 1) * 3) / 2 +
                    seriesIndex * (barW + 3);
                  return (
                    <rect
                      key={item.key}
                      x={bx}
                      y={pad.top + innerH - h}
                      width={barW}
                      height={Math.max(h, value > 0 ? 2 : 0)}
                      rx="2"
                      fill={item.color}
                      opacity={active == null || selected ? 1 : 0.35}
                    />
                  );
                })}
                {(labels.length <= 14 || index % 2 === 0 || selected) && (
                  <text x={x + groupW / 2} y={height - 8} textAnchor="middle" fill="var(--mute)" fontSize="11">
                    {label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        {active != null ? (
          <Tooltip label={labels[active] ?? ""} series={series} index={active} />
        ) : (
          <p className="mt-1 text-xs text-mute">
            Hover or click a column to inspect it. Use the legend to hide a series.
          </p>
        )}
      </div>
    </div>
  );
}

export function InteractiveLines({
  labels,
  series,
  height = 240,
}: {
  labels: string[];
  series: ChartSeries[];
  height?: number;
}) {
  const [hidden, setHidden] = useState<Record<string, boolean>>({});
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const active = pinned ?? hover;
  const visible = series.filter((item) => !hidden[item.key]);
  const max = niceMax(Math.max(1, ...visible.flatMap((item) => item.values)));
  const width = 760;
  const pad = { top: 18, right: 14, bottom: 30, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const ticks = useMemo(() => [0, 0.5, 1].map((part) => Math.round(max * part)), [max]);

  function xAt(index: number) {
    if (labels.length <= 1) {
      return pad.left + innerW / 2;
    }
    return pad.left + (index / (labels.length - 1)) * innerW;
  }

  function yAt(value: number) {
    return pad.top + innerH - (value / max) * innerH;
  }

  return (
    <div>
      <Legend
        series={series}
        hidden={hidden}
        onToggle={(key) => setHidden((current) => ({ ...current, [key]: !current[key] }))}
      />
      <div className="relative" onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${width} ${height}`} className="h-[240px] w-full" role="img">
          {ticks.map((tick) => {
            const y = yAt(tick);
            return (
              <g key={tick}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="var(--line)" />
                <text x={pad.left - 8} y={y + 4} textAnchor="end" fill="var(--mute)" fontSize="11">
                  {tick}
                </text>
              </g>
            );
          })}
          {visible.map((item) => {
            const d = item.values
              .map((value, index) => `${index === 0 ? "M" : "L"} ${xAt(index)} ${yAt(value)}`)
              .join(" ");
            return (
              <path
                key={item.key}
                d={d}
                fill="none"
                stroke={item.color}
                strokeWidth="2.4"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}
          {labels.map((label, index) => (
            <g key={`${label}-${index}`}>
              <rect
                x={xAt(index) - innerW / Math.max(labels.length, 1) / 2}
                y={pad.top}
                width={innerW / Math.max(labels.length, 1)}
                height={innerH}
                fill="transparent"
                onMouseEnter={() => setHover(index)}
                onClick={() => setPinned((current) => (current === index ? null : index))}
              />
              {active === index ? (
                <line
                  x1={xAt(index)}
                  x2={xAt(index)}
                  y1={pad.top}
                  y2={pad.top + innerH}
                  stroke="var(--brand)"
                  strokeDasharray="3 3"
                />
              ) : null}
              {visible.map((item) => (
                <circle
                  key={item.key}
                  cx={xAt(index)}
                  cy={yAt(item.values[index] ?? 0)}
                  r={active === index ? 4.5 : 3}
                  fill={item.color}
                />
              ))}
              {(labels.length <= 14 || index % 2 === 0 || active === index) && (
                <text x={xAt(index)} y={height - 8} textAnchor="middle" fill="var(--mute)" fontSize="11">
                  {label}
                </text>
              )}
            </g>
          ))}
        </svg>
        {active != null ? (
          <Tooltip label={labels[active] ?? ""} series={series} index={active} />
        ) : (
          <p className="mt-1 text-xs text-mute">Hover a point to inspect it. Click to keep the readout open.</p>
        )}
      </div>
    </div>
  );
}

export function ShareBars({
  rows,
}: {
  rows: { label: string; value: number; hint?: string; color?: string }[];
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const [active, setActive] = useState<string | null>(null);
  if (rows.length === 0) {
    return <p className="text-sm text-mute">No samples in this range.</p>;
  }
  return (
    <div className="space-y-3">
      {rows.map((row) => (
        <button
          key={row.label}
          type="button"
          className="block w-full text-left"
          onMouseEnter={() => setActive(row.label)}
          onFocus={() => setActive(row.label)}
          onMouseLeave={() => setActive(null)}
        >
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="truncate">{row.label}</span>
            <span className="text-mute">
              {row.value}
              {row.hint ? ` · ${row.hint}` : ""}
            </span>
          </div>
          <div className="h-2 rounded-full bg-raised">
            <div
              className="h-full rounded-full transition-[width]"
              style={{
                width: `${(row.value / max) * 100}%`,
                background: row.color ?? "var(--brand)",
                opacity: active && active !== row.label ? 0.45 : 1,
              }}
            />
          </div>
        </button>
      ))}
    </div>
  );
}

export function SplitMeter({
  left,
  right,
  leftLabel,
  rightLabel,
}: {
  left: number;
  right: number;
  leftLabel: string;
  rightLabel: string;
}) {
  const total = left + right;
  const leftShare = total === 0 ? 0 : (left / total) * 100;
  const rate = total === 0 ? "—" : `${Math.round(leftShare)}%`;
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <div className="font-display text-3xl">{rate}</div>
        <div className="text-sm text-mute">{total} total</div>
      </div>
      <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-raised">
        <div className="bg-live" style={{ width: `${leftShare}%` }} />
        <div className="bg-fail" style={{ width: `${total === 0 ? 0 : 100 - leftShare}%` }} />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-mute">{leftLabel}</div>
          <div className="font-display text-2xl">{left}</div>
        </div>
        <div>
          <div className="text-mute">{rightLabel}</div>
          <div className="font-display text-2xl">{right}</div>
        </div>
      </div>
    </div>
  );
}

export function MiniSpark({ values, color = "var(--brand)" }: { values: number[]; color?: string }) {
  if (values.length < 2) {
    return <div className="h-8" />;
  }
  const max = Math.max(...values, 1);
  const d = values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 28 - (value / max) * 22;
      return `${index === 0 ? "M" : "L"} ${x} ${y}`;
    })
    .join(" ");
  return (
    <svg viewBox="0 0 100 32" className="mt-3 h-8 w-full" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
