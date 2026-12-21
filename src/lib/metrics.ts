import { STAGE_DEFS, TARGETS, type Deployment, type HealthSample, type Metrics, type Target } from "./types";

function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index] ?? 0;
}

function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export function computeMetrics(deployments: Deployment[], health: HealthSample[]): Metrics {
  const finished = deployments.filter((item) => item.status === "success" || item.status === "failed");
  const successes = finished.filter((item) => item.status === "success");
  const failures = finished.filter((item) => item.status === "failed");
  const durations = successes
    .map((item) => item.durationMs)
    .filter((value): value is number => typeof value === "number");

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;

  const dailyMap = new Map<string, { success: number; failed: number; total: number }>();
  for (let i = 13; i >= 0; i -= 1) {
    const date = new Date(now - i * dayMs).toISOString().slice(0, 10);
    dailyMap.set(date, { success: 0, failed: 0, total: 0 });
  }
  for (const item of finished) {
    const key = dayKey(item.startedAt);
    const bucket = dailyMap.get(key);
    if (!bucket) {
      continue;
    }
    bucket.total += 1;
    if (item.status === "success") {
      bucket.success += 1;
    } else {
      bucket.failed += 1;
    }
  }

  const byTarget = Object.fromEntries(
    TARGETS.map((target) => {
      const items = finished.filter((item) => item.target === target);
      const ok = items.filter((item) => item.status === "success");
      return [
        target,
        {
          total: items.length,
          successes: ok.length,
          failures: items.length - ok.length,
          avgDurationMs: average(
            ok.map((item) => item.durationMs).filter((value): value is number => typeof value === "number"),
          ),
        },
      ];
    }),
  ) as Metrics["byTarget"];

  const ordered = [...finished].sort(
    (a, b) => new Date(a.startedAt).getTime() - new Date(b.startedAt).getTime(),
  );
  let currentStreak = 0;
  for (let i = ordered.length - 1; i >= 0; i -= 1) {
    if (ordered[i]?.status === "success") {
      currentStreak += 1;
    } else {
      break;
    }
  }

  const recoveries: number[] = [];
  for (const target of TARGETS) {
    const items = ordered.filter((item) => item.target === target);
    let failedAt: number | null = null;
    for (const item of items) {
      if (item.status === "failed") {
        failedAt = new Date(item.finishedAt ?? item.startedAt).getTime();
      } else if (item.status === "success" && failedAt != null) {
        recoveries.push(new Date(item.finishedAt ?? item.startedAt).getTime() - failedAt);
        failedAt = null;
      }
    }
  }

  const stageAverages = STAGE_DEFS.map((stage) => {
    const values = successes
      .flatMap((item) => item.stages)
      .filter((item) => item.id === stage.id && typeof item.durationMs === "number")
      .map((item) => item.durationMs as number);
    return { id: stage.id, label: stage.label, avgDurationMs: average(values) };
  });

  const healthLatencyMap = new Map<string, { checkedAt: string; workshop?: number; coursework?: number }>();
  for (const sample of [...health].reverse()) {
    const key = sample.checkedAt.slice(0, 16);
    const row = healthLatencyMap.get(key) ?? { checkedAt: sample.checkedAt };
    if (typeof sample.latencyMs === "number") {
      row[sample.target] = sample.latencyMs;
    }
    healthLatencyMap.set(key, row);
  }

  return {
    total: finished.length,
    successes: successes.length,
    failures: failures.length,
    successRate: finished.length === 0 ? 0 : successes.length / finished.length,
    avgDurationMs: average(durations),
    p95DurationMs: percentile(durations, 95),
    deploysLast7Days: finished.filter((item) => now - new Date(item.startedAt).getTime() <= 7 * dayMs).length,
    deploysLast24Hours: finished.filter((item) => now - new Date(item.startedAt).getTime() <= dayMs).length,
    meanTimeToRecoverMs: recoveries.length ? average(recoveries) : null,
    currentStreak,
    byTarget,
    daily: [...dailyMap.entries()].map(([date, value]) => ({ date, ...value })),
    durationTrend: successes.slice(0, 16).reverse().map((item) => ({
      id: item.id,
      startedAt: item.startedAt,
      durationMs: item.durationMs ?? 0,
      status: item.status,
    })),
    stageAverages,
    healthLatency: [...healthLatencyMap.values()].slice(-24),
  };
}

export function latestHealth(health: HealthSample[], target: Target): HealthSample | undefined {
  return health.find((sample) => sample.target === target);
}
