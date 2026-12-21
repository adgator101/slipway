"use client";

import { BarChart, Sparkline, StageBars } from "@/components/charts";
import { useConsole } from "@/components/console-context";
import { formatDuration, percent } from "@/lib/format";

export function MetricsPage() {
  const { overview } = useConsole();
  if (!overview) {
    return <p className="text-sm text-mute">Loading metrics…</p>;
  }

  const { metrics } = overview;

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Metrics</h1>
        <p className="mt-2 max-w-2xl text-mute">
          Success rate, deploy duration, recovery time, and site response time from Slipway history and health checks.
        </p>
      </section>

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Tile label="Success rate" value={metrics.total ? percent(metrics.successRate) : "—"} />
        <Tile label="Average duration" value={formatDuration(metrics.avgDurationMs)} />
        <Tile label="P95 duration" value={formatDuration(metrics.p95DurationMs)} />
        <Tile label="Time to recover" value={metrics.meanTimeToRecoverMs ? formatDuration(metrics.meanTimeToRecoverMs) : "—"} />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <article className="panel p-5">
          <h2 className="font-display text-2xl">Daily deploys</h2>
          <div className="mt-4">
            <BarChart
              values={metrics.daily.map((day) => ({ success: day.success, failed: day.failed }))}
              labels={metrics.daily.map((day) => day.date.slice(5))}
            />
          </div>
        </article>
        <article className="panel p-5">
          <h2 className="font-display text-2xl">Duration</h2>
          <div className="mt-4">
            <Sparkline points={metrics.durationTrend.map((item) => item.durationMs)} />
          </div>
          <h2 className="mt-6 font-display text-2xl">Site response time</h2>
          <div className="mt-4">
            <Sparkline color="var(--info)" points={metrics.healthLatency.map((item) => item.workshop ?? 0)} />
          </div>
        </article>
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <article className="panel p-5">
          <h2 className="font-display text-2xl">Average step time</h2>
          <p className="mt-1 text-sm text-mute">Successful deploys only</p>
          <div className="mt-4">
            <StageBars rows={metrics.stageAverages} />
          </div>
        </article>
        <article className="panel p-5">
          <h2 className="font-display text-2xl">By environment</h2>
          <div className="mt-4 space-y-4">
            {(["workshop", "coursework"] as const).map((target) => {
              const row = metrics.byTarget[target];
              return (
                <div key={target} className="rounded-lg border border-line p-4">
                  <div className="flex items-center justify-between">
                    <span className="capitalize font-medium">{target}</span>
                    <span className="text-sm text-mute">{row.total} deploys</span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2 text-sm">
                    <div>
                      <div className="text-mute">Succeeded</div>
                      <div>{row.successes}</div>
                    </div>
                    <div>
                      <div className="text-mute">Failed</div>
                      <div>{row.failures}</div>
                    </div>
                    <div>
                      <div className="text-mute">Average</div>
                      <div>{formatDuration(row.avgDurationMs)}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </article>
      </section>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <article className="panel p-4">
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
    </article>
  );
}
