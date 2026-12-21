"use client";

import Link from "next/link";
import { useConsole } from "@/components/console-context";
import { StatusLamp } from "@/components/marks";
import { StatusPill } from "@/components/status-pill";
import { formatDuration, formatRelative } from "@/lib/format";

export function EnvironmentsPage() {
  const { overview, refresh } = useConsole();

  if (!overview) {
    return <p className="text-sm text-mute">Loading environments…</p>;
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Environments</h1>
          <p className="mt-2 max-w-2xl text-mute">
            Workshop and coursework each have their own folder, database, and public URL on the college server.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => void refresh(true)}>
          Check sites
        </button>
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
        {overview.environments.map((env) => (
          <article key={env.target} className="panel p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <StatusLamp
                  tone={env.running ? "run" : env.health?.ok ? "live" : env.health ? "fail" : "idle"}
                  pulse={Boolean(env.running)}
                />
                <h2 className="font-display text-2xl">{env.label}</h2>
              </div>
              <StatusPill status={env.running?.status ?? env.lastDeploy?.status ?? "idle"} />
            </div>

            <div className="mt-5 grid gap-3 text-sm md:grid-cols-2">
              <Row label="Public URL" value={`${env.url}/`} />
              <Row label="Server folder" value={`~/${env.appDir}`} />
              <Row label="Database" value={env.dbName} />
              <Row label="HTTP status" value={env.health?.statusCode ? String(env.health.statusCode) : "—"} />
              <Row label="Response time" value={env.health?.latencyMs != null ? `${env.health.latencyMs}ms` : "—"} />
              <Row label="Last check" value={formatRelative(env.health?.checkedAt)} />
              <Row label="Last success" value={env.lastSuccess ? `${env.lastSuccess.branch} · ${formatRelative(env.lastSuccess.startedAt)}` : "None"} />
              <Row label="Last duration" value={formatDuration(env.lastSuccess?.durationMs)} />
            </div>

            {env.health?.error ? <p className="mt-4 text-sm text-fail">{env.health.error}</p> : null}

            <div className="mt-5 flex flex-wrap gap-2">
              <Link href={`/launch?target=${env.target}`} className="btn btn-primary">
                Deploy
              </Link>
              <a href={`${env.url}/`} target="_blank" rel="noreferrer" className="btn btn-secondary">
                Open site
              </a>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-1 break-all">{value}</div>
    </div>
  );
}
