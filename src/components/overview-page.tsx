"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { BarChart, ResponseTrend, Sparkline } from "@/components/charts";
import { useConsole } from "@/components/console-context";
import { EnvironmentCard } from "@/components/environment-card";
import { DeploymentList } from "@/components/deployment-list";
import { ArrowRight, RefreshCw, Rocket } from "lucide-react";
import { api } from "@/lib/client";
import { formatDuration, percent } from "@/lib/format";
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
  const [refreshing, setRefreshing] = useState(false);

  const username = overview?.settings.username ?? "";
  const repoUrl = overview?.settings.repoUrl ?? "";

  const checkChanges = useCallback(
    (signal?: AbortSignal) => {
      if (!username || !repoUrl) return;
      const params = new URLSearchParams({ username, repoUrl });
      return api<ChangesResponse>(`/api/changes?${params.toString()}`, { signal })
        .then((data) => {
          if (signal?.aborted) return;
          const names = data.branches.map((branch) => branch.name);
          const seen = readSeenBranches(repoUrl);
          if (!seen) writeSeenBranches(repoUrl, names);
          const dismissed = new Set(readDismissedChanges(repoUrl));
          setSuggestions(
            buildChangeSuggestions(data.branches, data.live, seen ?? names).filter(
              (item) => !dismissed.has(item.id),
            ),
          );
          setChangeError(null);
        })
        .catch((err: unknown) => {
          if (!signal?.aborted)
            setChangeError(err instanceof Error ? err.message : "Could not check GitHub for changes.");
        });
    },
    [repoUrl, username],
  );

  useEffect(() => {
    if (!username || !repoUrl) return;
    const controller = new AbortController();
    const check = () => void checkChanges(controller.signal);
    check();
    const timer = window.setInterval(check, 60_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [checkChanges, username, repoUrl]);

  if (loading && !overview) {
    return <p className="text-sm text-mute">Loading dashboard…</p>;
  }
  if (error && !overview) {
    return (
      <section className="panel p-6">
        <h1 className="font-display text-2xl">Couldn’t load your overview</h1>
        <p role="alert" className="my-3 text-fail">
          {error}
        </p>
        <button type="button" className="btn btn-secondary" onClick={() => void refresh(true)}>
          <RefreshCw size={16} /> Try again
        </button>
      </section>
    );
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

  const firstRun = recentDeployments.length === 0;
  const showSetup = !configured || firstRun;

  return (
    <div className="space-y-7">
      <section className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl md:text-4xl">Overview</h1>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={refreshing}
            onClick={async () => {
              setRefreshing(true);
              await Promise.all([refresh(true), checkChanges()]);
              setRefreshing(false);
            }}
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Refreshing…" : "Refresh status"}
          </button>
          {!showSetup && (
            <Link href="/launch" className="btn btn-primary">
              <Rocket size={16} /> New deployment
            </Link>
          )}
        </div>
      </section>

      {error && (
        <p role="alert" className="text-fail">
          {error}
        </p>
      )}
      {showSetup && (
        <section className="panel setup-panel">
          <div className="p-6 md:w-[56%] md:p-8">
            <h2 className="text-[1.75rem] leading-tight font-bold tracking-tight">
              {configured ? "Ready for your first deployment" : "Welcome to Slipway"}
            </h2>
            <p className="mt-2 max-w-[26rem] text-mute">
              {configured
                ? "Choose a branch and environment. You can try a practice run before deploying to the college server."
                : "Add your server username and GitHub repository to deploy your workshop and coursework apps."}
            </p>
            <Link href={configured ? "/launch" : "/settings"} className="btn btn-primary mt-5">
              {configured ? "New deployment" : "Set up account"} <ArrowRight size={17} />
            </Link>
          </div>
        </section>
      )}

      {configured && suggestions.length > 0 ? (
        <section className="panel border-brand/30 p-5">
          <h2 className="font-display text-2xl">Ready to deploy</h2>
          <p className="mt-1 text-sm text-mute">
            GitHub has changes that are not live yet. Slipway will not ship them until you deploy and enter the
            server password.
          </p>
          <div className="mt-4 space-y-3">
            {suggestions.map((suggestion) => (
              <article
                key={suggestion.id}
                className="rounded-lg border border-line bg-raised/60 p-4 wrap-anywhere"
              >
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
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => dismissSuggestion(suggestion)}
                  >
                    Not now
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {configured && changeError ? <p className="text-sm text-fail">{changeError}</p> : null}

      {metrics.total > 0 && (
        <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Metric
            label="Success rate"
            value={percent(metrics.successRate)}
            hint={`${metrics.successes} succeeded / ${metrics.failures} failed`}
          />
          <Metric
            label="Average duration"
            value={metrics.successes ? formatDuration(metrics.avgDurationMs) : "—"}
            hint={metrics.successes ? `p95 ${formatDuration(metrics.p95DurationMs)}` : "No successful deploys yet"}
          />
          <Metric
            label="Last 24 hours"
            value={String(metrics.deploysLast24Hours)}
            hint={`${metrics.deploysLast7Days} in 7 days`}
          />
          <Metric
            label="Time to recover"
            value={metrics.meanTimeToRecoverMs ? formatDuration(metrics.meanTimeToRecoverMs) : "—"}
            hint={`Current streak ${metrics.currentStreak}`}
          />
        </section>
      )}

      <section>
        <div className="mb-3.5 flex items-center justify-between">
          <h2 className="font-display">Environments</h2>
          <Link href="/environments" className="text-link">
            View details <ArrowRight size={15} />
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {environments.map((env) => (
            <EnvironmentCard key={env.target} env={env} hasAccount={Boolean(username)} />
          ))}
        </div>
      </section>

      <section className="panel overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-4 sm:px-5">
          <h2 className="font-display">Recent deployments</h2>
          <Link href="/deployments" className="text-link">
            View all <ArrowRight size={15} />
          </Link>
        </div>
        <DeploymentList
          rows={recentDeployments}
          recent
          empty="Your deployment history and logs will appear here."
        />
      </section>

      {metrics.total > 0 && (
        <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
          <article className="panel p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-2xl">Deploys over 14 days</h2>
            </div>
            <BarChart
              values={metrics.daily.map((day) => ({ success: day.success, failed: day.failed }))}
              labels={metrics.daily.map((day) => day.date)}
            />
          </article>
          <article className="panel p-5">
            <h2 className="font-display text-2xl">Duration trend</h2>
            <p className="mt-1 text-sm text-mute">Successful deploys, oldest to newest</p>
            <div className="mt-4">
              <Sparkline points={metrics.durationTrend.map((item) => item.durationMs)} />
            </div>
            <ResponseTrend samples={metrics.healthLatency} />
          </article>
        </section>
      )}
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
