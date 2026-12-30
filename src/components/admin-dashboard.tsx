"use client";

import { startRegistration } from "@simplewebauthn/browser";
import {
  Activity,
  ChartNoAxesColumn,
  KeyRound,
  Lock,
  Menu,
  Moon,
  Radio,
  Rocket,
  Sun,
  Users,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  InteractiveBars,
  InteractiveLines,
  MiniSpark,
  ShareBars,
  SplitMeter,
} from "@/components/admin-charts";
import { SlipwayMark } from "@/components/marks";
import { useTheme } from "@/components/theme";
import { formatStamp } from "@/lib/format";
import type { AdminAnalytics, AdminRangeKey, AnalyticsEvent } from "@/lib/types";

const NAV = [
  { id: "overview", label: "Overview", icon: ChartNoAxesColumn },
  { id: "traffic", label: "Traffic", icon: Users },
  { id: "deploys", label: "Deploys", icon: Rocket },
  { id: "ssh", label: "Connections", icon: Radio },
  { id: "activity", label: "Activity", icon: Activity },
] as const;

type Section = (typeof NAV)[number]["id"];

const RANGES: { id: AdminRangeKey; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7 days" },
  { id: "14d", label: "14 days" },
];

const PAGE_LABELS: Record<string, string> = {
  "/": "Overview",
  "/launch": "Deploy",
  "/how-it-works": "How it works",
  "/deployments": "Deployments",
  "/environments": "Environments",
  "/metrics": "Metrics",
  "/settings": "Settings",
};

function hourLabel(hour: number | null): string {
  if (hour == null) {
    return "—";
  }
  return `${String(hour).padStart(2, "0")}:00`;
}

function pageLabel(path: string): string {
  return PAGE_LABELS[path] ?? path;
}

function delta(current: number, previous: number): string {
  if (previous === 0) {
    return current === 0 ? "No change vs prior period" : "First activity in this period";
  }
  const change = ((current - previous) / previous) * 100;
  const rounded = Math.round(change);
  if (rounded === 0) {
    return "Flat vs prior period";
  }
  return `${rounded > 0 ? "+" : ""}${rounded}% vs prior period`;
}

function eventLabel(item: AnalyticsEvent): string {
  if (item.kind === "deploy_start") {
    return "Deploy started";
  }
  if (item.kind === "deploy_finish") {
    return item.status === "success" ? "Deploy succeeded" : "Deploy failed";
  }
  if (item.kind === "ssh") {
    return item.ok ? "SSH handshake ok" : "SSH handshake failed";
  }
  return item.kind.replace("_", " ");
}

function Kpi({
  label,
  value,
  hint,
  spark,
  color,
}: {
  label: string;
  value: string;
  hint: string;
  spark: number[];
  color?: string;
}) {
  return (
    <article className="panel p-4">
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
      <div className="mt-1 text-xs text-mute">{hint}</div>
      <MiniSpark values={spark} color={color} />
    </article>
  );
}

function Sidebar({
  section,
  onSelect,
  close,
}: {
  section: Section;
  onSelect: (next: Section) => void;
  close?: () => void;
}) {
  const { theme, toggle } = useTheme();
  const ThemeIcon = theme === "dark" ? Sun : Moon;
  return (
    <div className="flex min-h-full flex-col px-4 py-6">
      <div className="mb-10 flex items-center justify-between px-2">
        <div className="flex items-center gap-2.5">
          <SlipwayMark className="size-9" />
          <span className="font-display text-[1.65rem] leading-none">Slipway</span>
        </div>
        {close ? (
          <button onClick={close} aria-label="Close navigation" type="button" className="p-2">
            <X size={20} />
          </button>
        ) : null}
      </div>
      <nav aria-label="Analytics" className="space-y-1">
        <p className="sidebar-label">Analytics</p>
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-current={section === id ? "page" : undefined}
            className="nav-link w-full"
            onClick={() => {
              onSelect(id);
              close?.();
            }}
          >
            <Icon size={18} />
            {label}
          </button>
        ))}
      </nav>
      <div className="mt-auto pt-10">
        <button
          type="button"
          role="switch"
          aria-label="Dark mode"
          aria-checked={theme === "dark"}
          onClick={toggle}
          className="nav-link w-full"
        >
          <ThemeIcon size={18} />
          Dark mode
        </button>
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const router = useRouter();
  const menu = useRef<HTMLDialogElement>(null);
  const { theme, toggle } = useTheme();
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [range, setRange] = useState<AdminRangeKey>("today");
  const [section, setSection] = useState<Section>("overview");
  const [activityFilter, setActivityFilter] = useState<"all" | "deploy" | "ssh">("all");

  useEffect(() => {
    let alive = true;

    const load = () => {
      fetch("/api/admin/analytics", { cache: "no-store" })
        .then(async (response) => {
          if (response.status === 404) {
            window.location.reload();
            return null;
          }
          const payload = (await response.json()) as AdminAnalytics & { error?: string };
          if (!response.ok) {
            throw new Error(payload.error || "Could not load analytics.");
          }
          return payload;
        })
        .then((payload) => {
          if (!alive || !payload) {
            return;
          }
          setData(payload);
          setError(null);
        })
        .catch((err: unknown) => {
          if (!alive) {
            return;
          }
          setError(err instanceof Error ? err.message : "Could not load analytics.");
        });
    };

    load();
    const timer = window.setInterval(load, 15000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/");
  }

  async function addPasskey() {
    setBusy(true);
    setError(null);
    try {
      const optionsResponse = await fetch("/api/admin/webauthn/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) {
        throw new Error(options.error || "Could not start passkey registration.");
      }
      const attestation = await startRegistration({ optionsJSON: options });
      const verifyResponse = await fetch("/api/admin/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attestation),
      });
      const verify = await verifyResponse.json();
      if (!verifyResponse.ok) {
        throw new Error(verify.error || "Could not add passkey.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add passkey.");
    } finally {
      setBusy(false);
    }
  }

  const view = useMemo(() => {
    if (!data) {
      return null;
    }
    const breakdown = data.ranges[range];
    const days = range === "today" ? data.daily.slice(-1) : range === "7d" ? data.daily.slice(-7) : data.daily;
    const hourly = range === "today" ? data.hourlyToday : range === "7d" ? data.hourlyWeek : data.hourlyFortnight;
    const previous = breakdown.previous ?? { visitors: 0, pageViews: 0, deploys: 0, ssh: 0 };
    const peak = hourly.reduce(
      (best, item) => {
        const total = item.visits + item.deploys + item.ssh;
        return total > best.count ? { hour: item.hour, count: total } : best;
      },
      { hour: null as number | null, count: 0 },
    );
    return { breakdown, days, hourly, previous, peak };
  }, [data, range]);

  const activity = (data?.recent ?? []).filter((item) => {
    if (activityFilter === "deploy") {
      return item.kind.startsWith("deploy");
    }
    if (activityFilter === "ssh") {
      return item.kind === "ssh";
    }
    return true;
  });

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto bg-sidebar text-sidebar-text lg:block">
        <Sidebar section={section} onSelect={setSection} />
      </aside>
      <dialog
        ref={menu}
        aria-label="Navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-64 bg-sidebar text-sidebar-text backdrop:bg-black/40"
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            menu.current?.close();
          }
        }}
      >
        <Sidebar section={section} onSelect={setSection} close={() => menu.current?.close()} />
      </dialog>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between bg-sidebar px-3 py-3 text-sidebar-text lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            className="p-2"
            onClick={() => menu.current?.showModal()}
          >
            <Menu size={22} />
          </button>
          <div className="flex items-center gap-2">
            <SlipwayMark className="size-8" />
            <span className="font-display text-xl">Slipway</span>
          </div>
          <button
            type="button"
            aria-label={theme === "dark" ? "Use light mode" : "Use dark mode"}
            className="p-2"
            onClick={toggle}
          >
            {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
          </button>
        </div>

        <main className="mx-auto max-w-[1296px] space-y-6 px-4 py-6 sm:px-7 md:py-8 xl:px-10">
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-3xl md:text-4xl">Class analytics</h1>
              <p className="mt-2 max-w-2xl text-mute">
                Visits, deploys, and SSH handshakes counted in {data?.timezone ?? "Asia/Kathmandu"}. Hover a chart
                to inspect a point. Figures refresh every 15 seconds.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex rounded-lg border border-line bg-surface p-1">
                {RANGES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                      range === item.id ? "bg-raised text-text" : "text-mute"
                    }`}
                    onClick={() => setRange(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void addPasskey()}>
                  <KeyRound size={16} />
                  Add passkey
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => void logout()}>
                  <Lock size={16} />
                  Lock
                </button>
              </div>
            </div>
          </div>

          {error ? <p className="text-sm text-fail">{error}</p> : null}
          {!data || !view ? (
            <p className="text-sm text-mute">Loading analytics…</p>
          ) : (
            <>
              {section === "overview" || section === "traffic" || section === "deploys" || section === "ssh" ? (
                <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                  <Kpi
                    label="People"
                    value={String(view.breakdown.visitors)}
                    hint={
                      range === "14d"
                        ? `${data.visitors14Days} unique visitors`
                        : delta(view.breakdown.visitors, view.previous.visitors)
                    }
                    spark={data.daily.slice(-7).map((day) => day.visitors)}
                  />
                  <Kpi
                    label="Page views"
                    value={String(view.breakdown.pageViews)}
                    hint={
                      range === "14d"
                        ? "Across the last 14 days"
                        : delta(view.breakdown.pageViews, view.previous.pageViews)
                    }
                    spark={data.daily.slice(-7).map((day) => day.visits)}
                    color="var(--info)"
                  />
                  <Kpi
                    label="Deploys"
                    value={String(view.breakdown.deploys)}
                    hint={`${view.breakdown.deploySuccess} succeeded · ${view.breakdown.deployFailed} failed`}
                    spark={data.daily.slice(-7).map((day) => day.deploys)}
                    color="var(--live)"
                  />
                  <Kpi
                    label="SSH handshakes"
                    value={String(view.breakdown.ssh)}
                    hint={`${view.breakdown.sshOk} ok · ${view.breakdown.sshFailed} failed`}
                    spark={data.daily.slice(-7).map((day) => day.ssh)}
                    color="var(--violet)"
                  />
                </section>
              ) : null}

              {section === "overview" ? (
                <>
                  <section className="grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
                    <article className="panel p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h2 className="font-display">Usage over time</h2>
                          <p className="mt-1 text-sm text-mute">
                            {range === "today" ? "Hourly totals for today" : "Daily totals for the selected range"}
                          </p>
                        </div>
                        <div className="text-right text-sm text-mute">
                          Peak {hourLabel(view.peak.hour)}
                          <div>{view.peak.count} events</div>
                        </div>
                      </div>
                      <div className="mt-4">
                        <InteractiveLines
                          labels={
                            range === "today"
                              ? view.hourly.map((item) => String(item.hour).padStart(2, "0"))
                              : view.days.map((day) => day.date.slice(5))
                          }
                          series={
                            range === "today"
                              ? [
                                  { key: "visits", label: "Page views", color: "var(--info)", values: view.hourly.map((item) => item.visits) },
                                  { key: "deploys", label: "Deploys", color: "var(--brand)", values: view.hourly.map((item) => item.deploys) },
                                  { key: "ssh", label: "SSH", color: "var(--violet)", values: view.hourly.map((item) => item.ssh) },
                                ]
                              : [
                                  { key: "visits", label: "Page views", color: "var(--info)", values: view.days.map((day) => day.visits) },
                                  { key: "deploys", label: "Deploys", color: "var(--brand)", values: view.days.map((day) => day.deploys) },
                                  { key: "ssh", label: "SSH", color: "var(--violet)", values: view.days.map((day) => day.ssh) },
                                ]
                          }
                        />
                      </div>
                    </article>
                    <article className="panel p-5">
                      <h2 className="font-display">Deploy outcomes</h2>
                      <p className="mt-1 text-sm text-mute">Success rate for the selected range</p>
                      <div className="mt-5">
                        <SplitMeter
                          left={view.breakdown.deploySuccess}
                          right={view.breakdown.deployFailed}
                          leftLabel="Succeeded"
                          rightLabel="Failed"
                        />
                      </div>
                      <div className="mt-6 grid grid-cols-2 gap-3 text-sm">
                        <div className="rounded-lg bg-raised p-3">
                          <div className="text-mute">Deployers</div>
                          <div className="mt-1 font-display text-2xl">{view.breakdown.deployers}</div>
                        </div>
                        <div className="rounded-lg bg-raised p-3">
                          <div className="text-mute">Running now</div>
                          <div className="mt-1 font-display text-2xl">{data.activeDeployments}</div>
                        </div>
                      </div>
                    </article>
                  </section>

                  <section className="grid gap-4 xl:grid-cols-3">
                    <article className="panel p-5">
                      <h2 className="font-display">Pages</h2>
                      <p className="mt-1 mb-4 text-sm text-mute">Where people spent time</p>
                      <ShareBars
                        rows={view.breakdown.pages.map((item) => ({
                          label: pageLabel(item.path),
                          value: item.views,
                          hint: `${item.visitors} people`,
                          color: "var(--info)",
                        }))}
                      />
                    </article>
                    <article className="panel p-5">
                      <h2 className="font-display">Top deployers</h2>
                      <p className="mt-1 mb-4 text-sm text-mute">Accounts that launched apps</p>
                      <ShareBars
                        rows={view.breakdown.topDeployers.map((item) => ({
                          label: item.username,
                          value: item.deploys,
                          hint: `${item.successes} ok`,
                        }))}
                      />
                    </article>
                    <article className="panel p-5">
                      <h2 className="font-display">By environment</h2>
                      <p className="mt-1 mb-4 text-sm text-mute">Workshop and coursework launches</p>
                      <ShareBars
                        rows={[
                          {
                            label: "Workshop",
                            value: view.breakdown.byTarget.workshop.deploys,
                            hint: `${view.breakdown.byTarget.workshop.successes} ok`,
                            color: "var(--live)",
                          },
                          {
                            label: "Coursework",
                            value: view.breakdown.byTarget.coursework.deploys,
                            hint: `${view.breakdown.byTarget.coursework.successes} ok`,
                            color: "var(--brand)",
                          },
                        ]}
                      />
                    </article>
                  </section>
                </>
              ) : null}

              {section === "traffic" ? (
                <section className="grid gap-4 xl:grid-cols-2">
                  <article className="panel p-5">
                    <h2 className="font-display">Page views</h2>
                    <p className="mt-1 text-sm text-mute">
                      {range === "today" ? "Today by hour" : "Daily page views"}
                    </p>
                    <div className="mt-4">
                      {range === "today" ? (
                        <InteractiveLines
                          labels={view.hourly.map((item) => String(item.hour).padStart(2, "0"))}
                          series={[
                            { key: "visits", label: "Page views", color: "var(--info)", values: view.hourly.map((item) => item.visits) },
                          ]}
                        />
                      ) : (
                        <InteractiveLines
                          labels={view.days.map((day) => day.date.slice(5))}
                          series={[
                            { key: "visits", label: "Page views", color: "var(--info)", values: view.days.map((day) => day.visits) },
                            { key: "visitors", label: "People", color: "var(--brand)", values: view.days.map((day) => day.visitors) },
                          ]}
                        />
                      )}
                    </div>
                  </article>
                  <article className="panel p-5">
                    <h2 className="font-display">Busiest hours</h2>
                    <p className="mt-1 text-sm text-mute">Combined visits, deploys, and SSH in this range</p>
                    <div className="mt-4">
                      <InteractiveBars
                        labels={view.hourly.map((item) => String(item.hour).padStart(2, "0"))}
                        series={[
                          {
                            key: "total",
                            label: "Events",
                            color: "var(--brand)",
                            values: view.hourly.map((item) => item.visits + item.deploys + item.ssh),
                          },
                        ]}
                      />
                    </div>
                  </article>
                  <article className="panel p-5 xl:col-span-2">
                    <h2 className="font-display">Page breakdown</h2>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr>
                            <th className="px-3 py-2 font-medium">Page</th>
                            <th className="px-3 py-2 font-medium">Views</th>
                            <th className="px-3 py-2 font-medium">People</th>
                            <th className="px-3 py-2 font-medium">Share</th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.breakdown.pages.length === 0 ? (
                            <tr>
                              <td className="px-3 py-3 text-mute" colSpan={4}>
                                No page views recorded in this range.
                              </td>
                            </tr>
                          ) : (
                            view.breakdown.pages.map((item) => (
                              <tr key={item.path} className="border-t border-line">
                                <td className="px-3 py-2">{pageLabel(item.path)}</td>
                                <td className="px-3 py-2">{item.views}</td>
                                <td className="px-3 py-2">{item.visitors}</td>
                                <td className="px-3 py-2 text-mute">
                                  {view.breakdown.pageViews
                                    ? `${Math.round((item.views / view.breakdown.pageViews) * 100)}%`
                                    : "—"}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </article>
                </section>
              ) : null}

              {section === "deploys" ? (
                <section className="grid gap-4 xl:grid-cols-2">
                  <article className="panel p-5">
                    <h2 className="font-display">Deploy volume</h2>
                    <p className="mt-1 text-sm text-mute">Succeeded and failed launches</p>
                    <div className="mt-4">
                      <InteractiveBars
                        labels={
                          range === "today"
                            ? view.hourly.map((item) => String(item.hour).padStart(2, "0"))
                            : view.days.map((day) => day.date.slice(5))
                        }
                        series={
                          range === "today"
                            ? [
                                {
                                  key: "deploys",
                                  label: "Deploys",
                                  color: "var(--brand)",
                                  values: view.hourly.map((item) => item.deploys),
                                },
                              ]
                            : [
                                {
                                  key: "success",
                                  label: "Succeeded",
                                  color: "var(--live)",
                                  values: view.days.map((day) => day.deploySuccess),
                                },
                                {
                                  key: "failed",
                                  label: "Failed",
                                  color: "var(--fail)",
                                  values: view.days.map((day) => day.deployFailed),
                                },
                              ]
                        }
                      />
                    </div>
                  </article>
                  <article className="panel p-5">
                    <h2 className="font-display">Outcomes</h2>
                    <div className="mt-5">
                      <SplitMeter
                        left={view.breakdown.deploySuccess}
                        right={view.breakdown.deployFailed}
                        leftLabel="Succeeded"
                        rightLabel="Failed"
                      />
                    </div>
                    <div className="mt-6">
                      <ShareBars
                        rows={[
                          {
                            label: "Workshop",
                            value: view.breakdown.byTarget.workshop.deploys,
                            hint: `${view.breakdown.byTarget.workshop.failures} failed`,
                            color: "var(--live)",
                          },
                          {
                            label: "Coursework",
                            value: view.breakdown.byTarget.coursework.deploys,
                            hint: `${view.breakdown.byTarget.coursework.failures} failed`,
                          },
                        ]}
                      />
                    </div>
                  </article>
                  <article className="panel p-5 xl:col-span-2">
                    <h2 className="font-display">Deployers</h2>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr>
                            <th className="px-3 py-2 font-medium">Account</th>
                            <th className="px-3 py-2 font-medium">Deploys</th>
                            <th className="px-3 py-2 font-medium">Succeeded</th>
                            <th className="px-3 py-2 font-medium">Failed</th>
                            <th className="px-3 py-2 font-medium">Last launch</th>
                          </tr>
                        </thead>
                        <tbody>
                          {view.breakdown.topDeployers.length === 0 ? (
                            <tr>
                              <td className="px-3 py-3 text-mute" colSpan={5}>
                                No deploys in this range.
                              </td>
                            </tr>
                          ) : (
                            view.breakdown.topDeployers.map((item) => (
                              <tr key={item.username} className="border-t border-line">
                                <td className="px-3 py-2">{item.username}</td>
                                <td className="px-3 py-2">{item.deploys}</td>
                                <td className="px-3 py-2">{item.successes}</td>
                                <td className="px-3 py-2">{item.failures}</td>
                                <td className="px-3 py-2 text-mute">{formatStamp(item.lastAt)}</td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </article>
                </section>
              ) : null}

              {section === "ssh" ? (
                <section className="grid gap-4 xl:grid-cols-2">
                  <article className="panel p-5">
                    <h2 className="font-display">SSH handshakes</h2>
                    <p className="mt-1 text-sm text-mute">Deploy connections and connection tests</p>
                    <div className="mt-4">
                      {range === "today" ? (
                        <InteractiveLines
                          labels={view.hourly.map((item) => String(item.hour).padStart(2, "0"))}
                          series={[
                            { key: "ssh", label: "SSH", color: "var(--violet)", values: view.hourly.map((item) => item.ssh) },
                          ]}
                        />
                      ) : (
                        <InteractiveLines
                          labels={view.days.map((day) => day.date.slice(5))}
                          series={[
                            { key: "ssh", label: "Handshakes", color: "var(--violet)", values: view.days.map((day) => day.ssh) },
                            { key: "ok", label: "Succeeded", color: "var(--live)", values: view.days.map((day) => day.sshOk) },
                          ]}
                        />
                      )}
                    </div>
                  </article>
                  <article className="panel p-5">
                    <h2 className="font-display">Handshake results</h2>
                    <div className="mt-5">
                      <SplitMeter
                        left={view.breakdown.sshOk}
                        right={view.breakdown.sshFailed}
                        leftLabel="Succeeded"
                        rightLabel="Failed"
                      />
                    </div>
                    <div className="mt-6 rounded-lg bg-raised p-3 text-sm">
                      <div className="text-mute">Connection tests</div>
                      <div className="mt-1 font-display text-2xl">{view.breakdown.sshTests}</div>
                    </div>
                  </article>
                </section>
              ) : null}

              {section === "overview" || section === "activity" ? (
                <section className="panel p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h2 className="font-display">Recent activity</h2>
                      <p className="mt-1 text-sm text-mute">{data.activeDeployments} running now</p>
                    </div>
                    <div className="flex rounded-lg border border-line bg-surface p-1">
                      {(
                        [
                          ["all", "All"],
                          ["deploy", "Deploys"],
                          ["ssh", "SSH"],
                        ] as const
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          className={`rounded-md px-3 py-1.5 text-sm font-semibold ${
                            activityFilter === id ? "bg-raised text-text" : "text-mute"
                          }`}
                          onClick={() => setActivityFilter(id)}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr>
                          <th className="px-3 py-2 font-medium">When</th>
                          <th className="px-3 py-2 font-medium">Event</th>
                          <th className="px-3 py-2 font-medium">Account</th>
                          <th className="px-3 py-2 font-medium">Detail</th>
                        </tr>
                      </thead>
                      <tbody>
                        {activity.length === 0 ? (
                          <tr>
                            <td className="px-3 py-3 text-mute" colSpan={4}>
                              No deploy or SSH activity recorded yet.
                            </td>
                          </tr>
                        ) : (
                          activity.map((item) => (
                            <tr key={item.id} className="border-t border-line">
                              <td className="px-3 py-2">{formatStamp(item.at)}</td>
                              <td className="px-3 py-2">{eventLabel(item)}</td>
                              <td className="px-3 py-2">{item.username || "—"}</td>
                              <td className="px-3 py-2 text-mute">
                                {[item.target, item.source, item.status]
                                  .filter(Boolean)
                                  .join(" · ") || "—"}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : null}

              <p className="text-xs text-mute">
                Updated {formatStamp(data.generatedAt)}. Peak hour overall is {hourLabel(data.peakHourAllTime)}.
              </p>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
