"use client";

import { startRegistration } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { SlipwayMark } from "@/components/marks";
import { formatStamp } from "@/lib/format";
import type { AdminAnalytics } from "@/lib/types";

function hourLabel(hour: number | null): string {
  if (hour == null) {
    return "—";
  }
  return `${String(hour).padStart(2, "0")}:00`;
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <article className="panel p-4">
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-2 font-display text-3xl">{value}</div>
      {hint ? <div className="mt-1 text-xs text-mute">{hint}</div> : null}
    </article>
  );
}

export function AdminDashboard() {
  const router = useRouter();
  const [data, setData] = useState<AdminAnalytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const maxHour = Math.max(1, ...(data?.hourlyToday.map((item) => item.visits + item.deploys + item.ssh) ?? [1]));
  const maxDay = Math.max(1, ...(data?.daily.map((item) => item.visits + item.deploys) ?? [1]));

  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <SlipwayMark className="h-9 w-9" />
            <div>
              <div className="font-display text-xl leading-none">Slipway admin</div>
              <div className="mt-1 text-xs text-mute">Usage, deploys, and SSH activity</div>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void addPasskey()}>
              Add passkey
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => void logout()}>
              Lock
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 md:px-8">
        {error ? <p className="text-sm text-fail">{error}</p> : null}
        {!data ? (
          <p className="text-sm text-mute">Loading analytics…</p>
        ) : (
          <>
            <section>
              <h1 className="font-display text-3xl md:text-4xl">Today</h1>
              <p className="mt-2 text-mute">
                Counted in {data.timezone}. Page visits started when this dashboard shipped. Deploy and SSH history
                also includes earlier Slipway launches.
              </p>
            </section>

            <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              <Tile label="People today" value={String(data.visitorsToday)} hint={`${data.visitors7Days} in 7 days`} />
              <Tile label="Page views today" value={String(data.pageViewsToday)} hint={`${data.pageViews7Days} in 7 days`} />
              <Tile
                label="Deploys today"
                value={String(data.deploysToday)}
                hint={`${data.deploySuccessToday} succeeded / ${data.deployFailedToday} failed`}
              />
              <Tile
                label="SSH handshakes today"
                value={String(data.sshToday)}
                hint={`${data.sshOkToday} ok / ${data.sshFailedToday} failed`}
              />
              <Tile label="Deployers today" value={String(data.deployersToday)} hint={`${data.uniqueDeployers} all time`} />
              <Tile label="Connection tests today" value={String(data.sshTestsToday)} />
              <Tile
                label="Peak hour today"
                value={hourLabel(data.peakHourToday)}
                hint={`${data.peakHourTodayCount} events`}
              />
              <Tile
                label="Peak hour overall"
                value={hourLabel(data.peakHourAllTime)}
                hint={`${data.peakHourAllTimeCount} visits and deploys`}
              />
            </section>

            <section className="grid gap-4 xl:grid-cols-2">
              <article className="panel p-5">
                <h2 className="font-display text-2xl">Today by hour</h2>
                <div className="mt-4 flex h-36 items-end gap-1">
                  {data.hourlyToday.map((item) => {
                    const total = item.visits + item.deploys + item.ssh;
                    return (
                      <div key={item.hour} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex h-28 w-full items-end">
                          <div
                            className="w-full rounded-sm bg-brand"
                            style={{ height: `${Math.max(total === 0 ? 4 : (total / maxHour) * 100, 4)}%` }}
                            title={`${hourLabel(item.hour)} · ${item.visits} views · ${item.deploys} deploys · ${item.ssh} SSH`}
                          />
                        </div>
                        <span className="text-[10px] text-mute">{item.hour % 3 === 0 ? item.hour : ""}</span>
                      </div>
                    );
                  })}
                </div>
              </article>
              <article className="panel p-5">
                <h2 className="font-display text-2xl">Last 14 days</h2>
                <div className="mt-4 flex h-36 items-end gap-1.5">
                  {data.daily.map((item) => {
                    const total = item.visits + item.deploys;
                    return (
                      <div key={item.date} className="flex flex-1 flex-col items-center gap-2">
                        <div className="flex h-28 w-full items-end">
                          <div
                            className="w-full rounded-sm bg-info"
                            style={{ height: `${Math.max(total === 0 ? 4 : (total / maxDay) * 100, 4)}%` }}
                            title={`${item.date} · ${item.visitors} people · ${item.deploys} deploys`}
                          />
                        </div>
                        <span className="text-[11px] text-mute">{item.date.slice(8)}</span>
                      </div>
                    );
                  })}
                </div>
              </article>
            </section>

            <section className="panel p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl">Recent activity</h2>
                <span className="text-sm text-mute">{data.activeDeployments} running now</span>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-mute">
                    <tr>
                      <th className="py-2 font-medium">When</th>
                      <th className="py-2 font-medium">Event</th>
                      <th className="py-2 font-medium">Account</th>
                      <th className="py-2 font-medium">Detail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.recent.length === 0 ? (
                      <tr>
                        <td className="py-3 text-mute" colSpan={4}>
                          No deploy or SSH activity recorded yet.
                        </td>
                      </tr>
                    ) : (
                      data.recent.map((item) => (
                        <tr key={item.id} className="border-t border-line">
                          <td className="py-2">{formatStamp(item.at)}</td>
                          <td className="py-2">{item.kind.replace("_", " ")}</td>
                          <td className="py-2">{item.username || "—"}</td>
                          <td className="py-2 text-mute">
                            {[item.target, item.source, item.status, item.ok == null ? null : item.ok ? "ok" : "failed"]
                              .filter(Boolean)
                              .join(" · ")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
