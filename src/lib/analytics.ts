import { randomUUID } from "node:crypto";
import { deploymentUsername } from "./account-scope";
import { appendEvent, listDeployments, listEvents } from "./store";
import type {
  AdminAnalytics,
  AdminBreakdown,
  AnalyticsEvent,
  Deployment,
  Target,
} from "./types";

const TIMEZONE = "Asia/Kathmandu";

function dayKey(iso: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function hourKey(iso: string): number {
  const hour = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(new Date(iso));
  return Number(hour) % 24;
}

function shiftDay(base: string, delta: number): string {
  const date = new Date(`${base}T12:00:00+05:45`);
  date.setUTCDate(date.getUTCDate() + delta);
  return dayKey(date.toISOString());
}

export async function recordEvent(
  event: Omit<AnalyticsEvent, "id" | "at"> & { at?: string },
): Promise<void> {
  try {
    await appendEvent({
      id: randomUUID(),
      at: event.at ?? new Date().toISOString(),
      ...event,
    });
  } catch {
    // Analytics must never break deploys or page loads.
  }
}

export async function recordVisit(visitorId: string, path: string): Promise<void> {
  if (!visitorId || path.startsWith("/admin") || path.startsWith("/api/")) {
    return;
  }
  await recordEvent({ kind: "visit", visitorId, path });
}

export async function recordSsh(input: {
  username: string;
  ok: boolean;
  source: "deploy" | "test";
  target?: Target;
}): Promise<void> {
  await recordEvent({
    kind: "ssh",
    username: input.username,
    ok: input.ok,
    source: input.source,
    target: input.target,
  });
}

export async function recordDeployStart(deployment: Deployment, username: string): Promise<void> {
  await recordEvent({
    kind: "deploy_start",
    username,
    target: deployment.target,
    simulate: deployment.simulate,
  });
}

export async function recordDeployFinish(deployment: Deployment): Promise<void> {
  await recordEvent({
    kind: "deploy_finish",
    username: deploymentUsername(deployment),
    target: deployment.target,
    status: deployment.status,
    ok: deployment.status === "success",
    simulate: deployment.simulate,
  });
}

function peak(counts: number[]): { hour: number | null; count: number } {
  let hour: number | null = null;
  let count = 0;
  counts.forEach((value, index) => {
    if (value > count) {
      count = value;
      hour = index;
    }
  });
  return { hour: count > 0 ? hour : null, count };
}

function historicalDeployEvents(deployments: Deployment[], existing: AnalyticsEvent[]): AnalyticsEvent[] {
  const seen = new Set(
    existing.filter((item) => item.kind === "deploy_finish").map((item) => `${item.username}:${item.at}`),
  );
  return deployments
    .filter((item) => item.status === "success" || item.status === "failed")
    .filter((item) => !seen.has(`${deploymentUsername(item)}:${item.finishedAt ?? item.startedAt}`))
    .map((item) => ({
      id: `hist-${item.id}`,
      kind: "deploy_finish" as const,
      at: item.finishedAt ?? item.startedAt,
      username: deploymentUsername(item),
      target: item.target,
      status: item.status,
      ok: item.status === "success",
      simulate: item.simulate,
    }));
}

function historicalSshEvents(deployments: Deployment[], existing: AnalyticsEvent[]): AnalyticsEvent[] {
  if (existing.some((item) => item.kind === "ssh")) {
    return [];
  }
  return deployments.flatMap((item) => {
    const stage = item.stages.find((entry) => entry.id === "connect");
    if (!stage || stage.status === "pending" || stage.status === "skipped") {
      return [];
    }
    return [
      {
        id: `hist-ssh-${item.id}`,
        kind: "ssh" as const,
        at: stage.finishedAt ?? item.startedAt,
        username: deploymentUsername(item),
        target: item.target,
        ok: stage.status === "success",
        source: "deploy" as const,
        simulate: item.simulate,
      },
    ];
  });
}

export async function buildAdminAnalytics(): Promise<AdminAnalytics> {
  const [events, deployments] = await Promise.all([listEvents(), listDeployments()]);
  const merged = [
    ...events,
    ...historicalDeployEvents(deployments, events),
    ...historicalSshEvents(deployments, events),
  ];
  const today = dayKey(new Date().toISOString());
  const days = Array.from({ length: 14 }, (_, index) => shiftDay(today, index - 13));
  const week = new Set(days.slice(-7));

  const visits = merged.filter((item) => item.kind === "visit");
  const finishes = merged.filter(
    (item) => item.kind === "deploy_finish" && !item.simulate && (item.status === "success" || item.status === "failed"),
  );
  const ssh = merged.filter((item) => item.kind === "ssh" && !item.simulate);

  const visitorsToday = new Set(
    visits.filter((item) => dayKey(item.at) === today).map((item) => item.visitorId).filter(Boolean),
  );
  const visitors7Days = new Set(
    visits.filter((item) => week.has(dayKey(item.at))).map((item) => item.visitorId).filter(Boolean),
  );
  const fortnight = new Set(days);
  const visitors14Days = new Set(
    visits.filter((item) => fortnight.has(dayKey(item.at))).map((item) => item.visitorId).filter(Boolean),
  );
  const yesterday = shiftDay(today, -1);

  const hourlyToday = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    visits: visits.filter((item) => dayKey(item.at) === today && hourKey(item.at) === hour).length,
    deploys: finishes.filter((item) => dayKey(item.at) === today && hourKey(item.at) === hour).length,
    ssh: ssh.filter((item) => dayKey(item.at) === today && hourKey(item.at) === hour).length,
  }));
  const hourlyWeek = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    visits: visits.filter((item) => week.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
    deploys: finishes.filter((item) => week.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
    ssh: ssh.filter((item) => week.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
  }));
  const hourlyFortnight = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    visits: visits.filter((item) => fortnight.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
    deploys: finishes.filter((item) => fortnight.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
    ssh: ssh.filter((item) => fortnight.has(dayKey(item.at)) && hourKey(item.at) === hour).length,
  }));
  const hourlyAll = Array.from({ length: 24 }, (_, hour) =>
    visits.filter((item) => hourKey(item.at) === hour).length +
    finishes.filter((item) => hourKey(item.at) === hour).length,
  );
  const peakToday = peak(hourlyToday.map((item) => item.visits + item.deploys + item.ssh));
  const peakAll = peak(hourlyAll);

  const daily = days.map((date) => {
    const dayFinishes = finishes.filter((item) => dayKey(item.at) === date);
    const daySsh = ssh.filter((item) => dayKey(item.at) === date);
    return {
      date,
      visitors: new Set(
        visits.filter((item) => dayKey(item.at) === date).map((item) => item.visitorId).filter(Boolean),
      ).size,
      visits: visits.filter((item) => dayKey(item.at) === date).length,
      deploys: dayFinishes.length,
      deploySuccess: dayFinishes.filter((item) => item.status === "success").length,
      deployFailed: dayFinishes.filter((item) => item.status === "failed").length,
      ssh: daySsh.length,
      sshOk: daySsh.filter((item) => item.ok).length,
    };
  });

  const todayFinishes = finishes.filter((item) => dayKey(item.at) === today);
  const todaySsh = ssh.filter((item) => dayKey(item.at) === today);
  const yesterdayFinishes = finishes.filter((item) => dayKey(item.at) === yesterday);
  const finishes14 = finishes.filter((item) => fortnight.has(dayKey(item.at)));
  const ssh14 = ssh.filter((item) => fortnight.has(dayKey(item.at)));
  const ssh7 = ssh.filter((item) => week.has(dayKey(item.at)));

  const todaySet = new Set([today]);
  const yesterdaySet = new Set([yesterday]);
  const priorWeek = new Set(days.slice(0, 7));
  const ranges = {
    today: {
      ...buildBreakdown(visits, finishes, ssh, todaySet),
      previous: periodTotals(visits, finishes, ssh, yesterdaySet),
    },
    "7d": {
      ...buildBreakdown(visits, finishes, ssh, week),
      previous: periodTotals(visits, finishes, ssh, priorWeek),
    },
    "14d": {
      ...buildBreakdown(visits, finishes, ssh, fortnight),
      previous: null,
    },
  };
  const fortnightBreakdown = ranges["14d"];

  return {
    generatedAt: new Date().toISOString(),
    timezone: TIMEZONE,
    visitorsToday: visitorsToday.size,
    visitors7Days: visitors7Days.size,
    visitors14Days: visitors14Days.size,
    visitorsYesterday: new Set(
      visits.filter((item) => dayKey(item.at) === yesterday).map((item) => item.visitorId).filter(Boolean),
    ).size,
    pageViewsToday: visits.filter((item) => dayKey(item.at) === today).length,
    pageViews7Days: visits.filter((item) => week.has(dayKey(item.at))).length,
    pageViews14Days: visits.filter((item) => fortnight.has(dayKey(item.at))).length,
    pageViewsYesterday: visits.filter((item) => dayKey(item.at) === yesterday).length,
    deploysToday: todayFinishes.length,
    deploys7Days: finishes.filter((item) => week.has(dayKey(item.at))).length,
    deploys14Days: finishes14.length,
    deploysYesterday: yesterdayFinishes.length,
    deploySuccessToday: todayFinishes.filter((item) => item.status === "success").length,
    deployFailedToday: todayFinishes.filter((item) => item.status === "failed").length,
    deploySuccess14Days: finishes14.filter((item) => item.status === "success").length,
    deployFailed14Days: finishes14.filter((item) => item.status === "failed").length,
    deployersToday: ranges.today.deployers,
    deployers7Days: ranges["7d"].deployers,
    deployers14Days: ranges["14d"].deployers,
    sshToday: todaySsh.length,
    ssh7Days: ssh7.length,
    ssh14Days: ssh14.length,
    sshYesterday: ssh.filter((item) => dayKey(item.at) === yesterday).length,
    sshOkToday: todaySsh.filter((item) => item.ok).length,
    sshFailedToday: todaySsh.filter((item) => item.ok === false).length,
    sshOk14Days: ssh14.filter((item) => item.ok).length,
    sshFailed14Days: ssh14.filter((item) => item.ok === false).length,
    sshTestsToday: todaySsh.filter((item) => item.source === "test").length,
    peakHourToday: peakToday.hour,
    peakHourTodayCount: peakToday.count,
    peakHourAllTime: peakAll.hour,
    peakHourAllTimeCount: peakAll.count,
    hourlyToday,
    hourlyWeek,
    hourlyFortnight,
    daily,
    pages: fortnightBreakdown.pages,
    deployers: fortnightBreakdown.topDeployers,
    byTarget: fortnightBreakdown.byTarget,
    ranges,
    recent: merged
      .filter((item) => item.kind !== "visit")
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 30),
    activeDeployments: deployments.filter((item) => item.status === "running" || item.status === "queued")
      .length,
    uniqueDeployers: new Set(finishes.map((item) => item.username).filter(Boolean)).size,
  };
}

function buildBreakdown(
  visits: AnalyticsEvent[],
  finishes: AnalyticsEvent[],
  ssh: AnalyticsEvent[],
  days: Set<string>,
): AdminBreakdown {
  const rangeVisits = visits.filter((item) => days.has(dayKey(item.at)));
  const rangeFinishes = finishes.filter((item) => days.has(dayKey(item.at)));
  const rangeSsh = ssh.filter((item) => days.has(dayKey(item.at)));

  const pageMap = new Map<string, { views: number; visitors: Set<string> }>();
  for (const visit of rangeVisits) {
    const path = visit.path || "/";
    const row = pageMap.get(path) ?? { views: 0, visitors: new Set<string>() };
    row.views += 1;
    if (visit.visitorId) {
      row.visitors.add(visit.visitorId);
    }
    pageMap.set(path, row);
  }

  const deployerMap = new Map<
    string,
    { deploys: number; successes: number; failures: number; lastAt: string }
  >();
  for (const item of rangeFinishes) {
    const username = item.username || "unknown";
    const row = deployerMap.get(username) ?? { deploys: 0, successes: 0, failures: 0, lastAt: item.at };
    row.deploys += 1;
    if (item.status === "success") {
      row.successes += 1;
    } else {
      row.failures += 1;
    }
    if (item.at > row.lastAt) {
      row.lastAt = item.at;
    }
    deployerMap.set(username, row);
  }

  const byTarget = {
    workshop: { deploys: 0, successes: 0, failures: 0 },
    coursework: { deploys: 0, successes: 0, failures: 0 },
  };
  for (const item of rangeFinishes) {
    if (!item.target) {
      continue;
    }
    byTarget[item.target].deploys += 1;
    if (item.status === "success") {
      byTarget[item.target].successes += 1;
    } else {
      byTarget[item.target].failures += 1;
    }
  }

  return {
    visitors: new Set(rangeVisits.map((item) => item.visitorId).filter(Boolean)).size,
    pageViews: rangeVisits.length,
    deploys: rangeFinishes.length,
    deploySuccess: rangeFinishes.filter((item) => item.status === "success").length,
    deployFailed: rangeFinishes.filter((item) => item.status === "failed").length,
    deployers: new Set(rangeFinishes.map((item) => item.username).filter(Boolean)).size,
    ssh: rangeSsh.length,
    sshOk: rangeSsh.filter((item) => item.ok).length,
    sshFailed: rangeSsh.filter((item) => item.ok === false).length,
    sshTests: rangeSsh.filter((item) => item.source === "test").length,
    pages: [...pageMap.entries()]
      .map(([path, row]) => ({ path, views: row.views, visitors: row.visitors.size }))
      .sort((a, b) => b.views - a.views)
      .slice(0, 8),
    topDeployers: [...deployerMap.entries()]
      .map(([username, row]) => ({ username, ...row }))
      .sort((a, b) => b.deploys - a.deploys)
      .slice(0, 10),
    byTarget,
    previous: null,
  };
}

function periodTotals(
  visits: AnalyticsEvent[],
  finishes: AnalyticsEvent[],
  ssh: AnalyticsEvent[],
  days: Set<string>,
): { visitors: number; pageViews: number; deploys: number; ssh: number } {
  const rangeVisits = visits.filter((item) => days.has(dayKey(item.at)));
  return {
    visitors: new Set(rangeVisits.map((item) => item.visitorId).filter(Boolean)).size,
    pageViews: rangeVisits.length,
    deploys: finishes.filter((item) => days.has(dayKey(item.at))).length,
    ssh: ssh.filter((item) => days.has(dayKey(item.at))).length,
  };
}
