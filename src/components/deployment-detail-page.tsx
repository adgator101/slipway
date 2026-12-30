"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Pipeline } from "@/components/pipeline";
import { StatusPill } from "@/components/status-pill";
import { api } from "@/lib/client";
import { formatDuration, formatStamp, shortId } from "@/lib/format";
import { readLocalAccount } from "@/lib/local-account";
import type { Deployment } from "@/lib/types";

export function DeploymentDetailPage({ id }: { id: string }) {
  const [deployment, setDeployment] = useState<Deployment | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let source: EventSource | null = null;
    let cancelled = false;

    async function boot() {
      try {
        const username = readLocalAccount().username;
        const query = username ? `?username=${encodeURIComponent(username)}` : "";
        const data = await api<{ deployment: Deployment }>(`/api/deployments/${id}${query}`);
        if (cancelled) {
          return;
        }
        setDeployment(data.deployment);
        if (data.deployment.status === "running" || data.deployment.status === "queued") {
          source = new EventSource(`/api/deployments/${id}/stream${query}`);
          source.onmessage = (event) => {
            const payload = JSON.parse(event.data) as { deployment: Deployment };
            setDeployment(payload.deployment);
            if (payload.deployment.status !== "running" && payload.deployment.status !== "queued") {
              source?.close();
            }
          };
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load deploy.");
      }
    }

    void boot();
    return () => {
      cancelled = true;
      source?.close();
    };
  }, [id]);

  if (error) {
    return <p className="text-fail">{error}</p>;
  }
  if (!deployment) {
    return <p className="text-sm text-mute">Loading deploy log…</p>;
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-sm text-mute">Deploy {shortId(deployment.id)}</p>
          <h1 className="mt-1 font-display text-3xl capitalize md:text-4xl">{deployment.target}</h1>
          <p className="mt-2 break-all text-sm text-mute">
            {deployment.branch}
            {deployment.commit ? ` @ ${deployment.commit}` : ""} · {deployment.url}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusPill status={deployment.status} />
          <Link href="/deployments" className="btn btn-secondary">
            Back to history
          </Link>
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-4">
        <Fact label="Started" value={formatStamp(deployment.startedAt)} />
        <Fact label="Duration" value={formatDuration(deployment.durationMs)} />
        <Fact label="Database" value={deployment.dbName} />
        <Fact label="Mode" value={deployment.simulate ? "Practice" : "Live"} />
      </section>

      <section className="panel p-5">
        <h2 className="mb-4 font-display text-2xl">Steps</h2>
        <Pipeline stages={deployment.stages} />
      </section>

      {deployment.error ? <div className="panel border-fail/30 p-4 text-sm text-fail">{deployment.error}</div> : null}

      <section className="panel overflow-hidden">
        <div className="border-b border-line px-5 py-3 text-sm font-medium text-mute">Log</div>
        <pre className="log-view scrollbar-thin max-h-[480px] overflow-auto bg-[var(--log)] p-5 font-mono text-[12px] leading-6 text-[var(--log-text)]">
          {deployment.logs.length === 0
            ? "Waiting for the first line…"
            : deployment.logs.map((line) => (
                <div key={`${line.t}-${line.line}`} className={line.stream === "stderr" ? "text-fail" : line.stream === "system" ? "text-info" : ""}>
                  <span className="text-mute">
                    {new Date(line.t).toLocaleTimeString("en-GB", { hour12: false })}
                  </span>{" "}
                  {line.line}
                </div>
              ))}
        </pre>
      </section>
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <article className="panel p-4">
      <div className="text-sm text-mute">{label}</div>
      <div className="mt-2 break-all text-sm">{value}</div>
    </article>
  );
}
