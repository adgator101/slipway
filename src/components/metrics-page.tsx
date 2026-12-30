"use client";

import Link from "next/link";
import { BarChart, ResponseTrend, Sparkline, StageBars } from "@/components/charts";
import { useConsole } from "@/components/console-context";
import { formatDuration, percent } from "@/lib/format";

export function MetricsPage() {
  const { overview, error } = useConsole();
  if (error && !overview)
    return (
      <p role="alert" className="text-fail">
        {error}
      </p>
    );
  if (!overview) {
    return <p className="text-sm text-mute">Loading metrics…</p>;
  }

  const { metrics } = overview;

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Metrics</h1>
        <p className="mt-2 max-w-2xl text-mute">
          Success rate, deploy duration, recovery time, and site response time from Slipway history and health
          checks.
        </p>
      </section>

      {!metrics.total && !metrics.healthLatency.length ? (
        <section className="panel p-6">
          <h2 className="font-display">No metrics yet</h2>
          <p className="mt-1 mb-4 text-mute">Deployment results and site checks will appear here.</p>
          <Link href={overview.configured ? "/launch" : "/settings"} className="btn btn-primary">
            {overview.configured ? "New deployment" : "Set up account"}
          </Link>
        </section>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Tile label="Success rate" value={metrics.total ? percent(metrics.successRate) : "—"} />
            <Tile label="Average duration" value={formatDuration(metrics.avgDurationMs)} />
            <Tile label="P95 duration" value={formatDuration(metrics.p95DurationMs)} />
            <Tile
              label="Time to recover"
              value={metrics.meanTimeToRecoverMs ? formatDuration(metrics.meanTimeToRecoverMs) : "—"}
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <article className="panel p-5">
              <h2 className="font-display text-2xl">Deploys over 14 days</h2>
              <div className="mt-4">
                <BarChart
                  values={metrics.daily.map((day) => ({ success: day.success, failed: day.failed }))}
                  labels={metrics.daily.map((day) => day.date)}
                />
              </div>
            </article>
            <article className="panel p-5">
              <h2 className="font-display text-2xl">Duration</h2>
              <div className="mt-4">
                <Sparkline points={metrics.durationTrend.map((item) => item.durationMs)} />
              </div>
              <ResponseTrend samples={metrics.healthLatency} />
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
        </>
      )}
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
