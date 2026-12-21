"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BarChart, Sparkline } from "@/components/charts";
import { useConsole } from "@/components/console-context";
import { StatusLamp } from "@/components/marks";
import { StatusPill } from "@/components/status-pill";
import { api } from "@/lib/client";
import { formatDuration, formatRelative, percent, shortId } from "@/lib/format";
import type { GitHubBranch } from "@/lib/github";
import {
  buildChangeSuggestions,
  dismissChange,
  readDismissedChanges,
  readSeenBranches,
  rememberSeenBranches,
  writeSeenBranches,
  type ChangeSuggestion,
  type LiveTarget,
} from "@/lib/repo-watch";

type ChangesResponse = {
  repo: string;
  checkedAt: string;
  branches: GitHubBranch[];
  live: LiveTarget[];
};

export function OverviewPage() {
  const { overview, loading, error, refresh } = useConsole();
  const [suggestions, setSuggestions] = useState<ChangeSuggestion[]>([]);
  const [changeError, setChangeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const username = overview?.settings.username ?? "";
  const repoUrl = overview?.settings.repoUrl ?? "";

  const checkChanges = useCallback(async () => {
    if (!username || !repoUrl) {
      setSuggestions([]);
      setChangeError(null);
      return;
    }
    setChecking(true);
    try {
      const params = new URLSearchParams({ username, repoUrl });
      const data = await api<ChangesResponse>(`/api/changes?${params.toString()}`);
      const names = data.branches.map((branch) => branch.name);
      const seen = readSeenBranches(repoUrl);
      if (!seen) {
        writeSeenBranches(repoUrl, names);
      }
      const dismissed = new Set(readDismissedChanges(repoUrl));
      setSuggestions(
        buildChangeSuggestions(data.branches, data.live, seen ?? names).filter((item) => !dismissed.has(item.id)),
      );
      setChangeError(null);
    } catch (err) {
      setChangeError(err instanceof Error ? err.message : "Could not check GitHub for changes.");
    } finally {
      setChecking(false);
    }
  }, [repoUrl, username]);

  useEffect(() => {
    void checkChanges();
    const timer = window.setInterval(() => void checkChanges(), 60_000);
    return () => window.clearInterval(timer);
  }, [checkChanges]);

  if (loading && !overview) {
    return <p className="text-sm text-mute">Loading dashboard…</p>;
  }
  if (error && !overview) {
    return <p className="text-fail">{error}</p>;
  }
  if (!overview) {
    return null;
  }

  const { metrics, environments, recentDeployments, configured } = overview;

  function dismissSuggestion(suggestion: ChangeSuggestion) {
    rememberSeenBranches(repoUrl, [suggestion.branch]);
    dismissChange(repoUrl, suggestion.id);
    setSuggestions((current) => current.filter((item) => item.id !== suggestion.id));
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Overview</h1>
          <p className="mt-2 max-w-2xl text-mute">
            Deploy workshop and coursework from GitHub to the college server, then check that both sites are up.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              void refresh(true);
              void checkChanges();
            }}
          >
            Refresh status
          </button>
          {!configured ? (
            <Link href="/settings" className="btn btn-primary">
              Open settings
            </Link>
          ) : (
            <Link href="/launch" className="btn btn-primary">
              Deploy
            </Link>
          )}
        </div>
      </section>

      {!configured ? (
        <div className="panel border-brand/30 p-4 text-sm">
          Enter your server username and GitHub repository on Deploy before shipping.
        </div>
      ) : null}

      {configured && suggestions.length > 0 ? (
        <section className="panel border-brand/30 p-5">
          <h2 className="font-display text-2xl">Ready to deploy</h2>
          <p className="mt-1 text-sm text-mute">
            GitHub has changes that are not live yet. Slipway will not ship them until you deploy and enter the
            server password.
          </p>
          <div className="mt-4 space-y-3">
            {suggestions.map((suggestion) => (
              <article key={suggestion.id} className="border border-line bg-raised/60 p-4">
                <div className="font-semibold">{suggestion.title}</div>
                <p className="mt-1 text-sm text-mute">{suggestion.detail}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {suggestion.targets.map((target) => (
                    <Link
                      key={target}
                      href={`/launch?target=${target}&branch=${encodeURIComponent(suggestion.branch)}`}
                      className="btn btn-primary"
                      onClick={() => rememberSeenBranches(repoUrl, [suggestion.branch])}
                    >
                      Deploy {target}
                    </Link>
                  ))}
                  <button type="button" className="btn btn-secondary" onClick={() => dismissSuggestion(suggestion)}>
                    Not now
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {configured && changeError ? <p className="text-sm text-fail">{changeError}</p> : null}
      {configured && checking && suggestions.length === 0 && !changeError ? (
        <p className="text-sm text-mute">Checking GitHub for new branches and commits…</p>
      ) : null}

      {metrics.total === 0 ? (
        <div className="panel p-4 text-sm text-mute">
          No deployments yet. Start a workshop or coursework deploy to fill this dashboard.
        </div>
      ) : null}

      <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Metric label="Success rate" value={metrics.total ? percent(metrics.successRate) : "—"} hint={`${metrics.successes} succeeded / ${metrics.failures} failed`} />
        <Metric
          label="Average duration"
          value={metrics.successes ? formatDuration(metrics.avgDurationMs) : "—"}
          hint={metrics.successes ? `p95 ${formatDuration(metrics.p95DurationMs)}` : "No successful deploys yet"}
        />
        <Metric label="Last 24 hours" value={String(metrics.deploysLast24Hours)} hint={`${metrics.deploysLast7Days} in 7 days`} />
        <Metric
          label="Time to recover"
          value={metrics.meanTimeToRecoverMs ? formatDuration(metrics.meanTimeToRecoverMs) : "—"}
          hint={`Current streak ${metrics.currentStreak}`}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        {environments.map((env) => (
          <article key={env.target} className="panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <StatusLamp
                    tone={env.running ? "run" : env.health?.ok ? "live" : env.health ? "fail" : "idle"}
                    pulse={Boolean(env.running)}
                  />
                  <h2 className="font-display text-2xl">{env.label}</h2>
                </div>
                <p className="mt-1 break-all text-sm text-mute">{env.url}</p>
              </div>
              <StatusPill status={env.running?.status ?? env.lastDeploy?.status ?? "idle"} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <Info label="Folder" value={env.appDir} />
              <Info label="Database" value={env.dbName} />
              <Info label="Last deploy" value={formatRelative(env.lastDeploy?.startedAt)} />
              <Info
                label="Site status"
                value={
                  env.health
                    ? `${env.health.ok ? "Online" : "Offline"} · ${env.health.latencyMs ?? "—"}ms`
                    : "Not checked"
                }
              />
            </dl>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/launch?target=${env.target}`} className="btn btn-primary">
                Deploy {env.label}
              </Link>
              <a href={`${env.url}/`} target="_blank" rel="noreferrer" className="btn btn-secondary">
                Open site
              </a>
            </div>
          </article>
        ))}
      </section>

      <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <article className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-2xl">Deploys over 14 days</h2>
          </div>
          <BarChart
            values={metrics.daily.map((day) => ({ success: day.success, failed: day.failed }))}
            labels={metrics.daily.map((day) => day.date.slice(8))}
          />
        </article>
        <article className="panel p-5">
          <h2 className="font-display text-2xl">Duration trend</h2>
          <p className="mt-1 text-sm text-mute">Successful deploys, oldest to newest</p>
          <div className="mt-4">
            <Sparkline points={metrics.durationTrend.map((item) => item.durationMs)} />
          </div>
          <div className="mt-4">
            <Sparkline
              color="var(--info)"
              points={metrics.healthLatency.map((item) => item.workshop ?? item.coursework ?? 0)}
            />
            <p className="mt-1 text-sm text-mute">Site response time</p>
          </div>
        </article>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-display text-2xl">Recent deployments</h2>
          <Link href="/deployments" className="text-sm font-semibold text-brand">
            View all
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-mute">
              <tr>
                <th className="px-5 py-3 font-medium">ID</th>
                <th className="px-5 py-3 font-medium">Environment</th>
                <th className="px-5 py-3 font-medium">Branch</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Duration</th>
                <th className="px-5 py-3 font-medium">When</th>
              </tr>
            </thead>
            <tbody>
              {recentDeployments.length === 0 ? (
                <tr>
                  <td className="px-5 py-6 text-mute" colSpan={6}>
                    No deployments yet.
                  </td>
                </tr>
              ) : (
                recentDeployments.map((item) => (
                  <tr key={item.id} className="border-t border-line hover:bg-raised/70">
                    <td className="px-5 py-3 font-mono">
                      <Link href={`/deployments/${item.id}`} className="text-brand">
                        {shortId(item.id)}
                      </Link>
                    </td>
                    <td className="px-5 py-3 capitalize">{item.target}</td>
                    <td className="px-5 py-3 font-mono">{item.branch}</td>
                    <td className="px-5 py-3">
                      <StatusPill status={item.status} />
                    </td>
                    <td className="px-5 py-3">{formatDuration(item.durationMs)}</td>
                    <td className="px-5 py-3 text-mute">{formatRelative(item.startedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="panel p-4">
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
      <div className="mt-1 text-sm text-mute">{hint}</div>
    </article>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="mt-1 break-all">{value}</dd>
    </div>
  );
}
