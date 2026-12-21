"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StatusPill } from "@/components/status-pill";
import { api } from "@/lib/client";
import { formatDuration, formatStamp, shortId } from "@/lib/format";
import { readLocalAccount } from "@/lib/local-account";
import type { Deployment, Target } from "@/lib/types";

export function DeploymentsPage() {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [filter, setFilter] = useState<"all" | Target>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const username = readLocalAccount().username;
    const query = username ? `?username=${encodeURIComponent(username)}` : "";
    void api<{ deployments: Deployment[] }>(`/api/deployments${query}`)
      .then((data) => setDeployments(data.deployments))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load history."));
  }, []);

  const rows = deployments.filter((item) => filter === "all" || item.target === filter);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Deployments</h1>
          <p className="mt-2 text-mute">
            Your deploys from this visit, including practice runs and failures.
          </p>
        </div>
        <div className="flex gap-2">
          {(["all", "workshop", "coursework"] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setFilter(item)}
              className={`btn capitalize ${filter === item ? "btn-primary" : "btn-secondary"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {error ? <p className="text-fail">{error}</p> : null}

      <section className="panel overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-mute">
            <tr>
              <th className="px-5 py-3 font-medium">Deploy</th>
              <th className="px-5 py-3 font-medium">Environment</th>
              <th className="px-5 py-3 font-medium">Branch</th>
              <th className="px-5 py-3 font-medium">Commit</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Duration</th>
              <th className="px-5 py-3 font-medium">Started</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id} className="border-t border-line hover:bg-raised/70">
                <td className="px-5 py-3 font-mono">
                  <Link href={`/deployments/${item.id}`} className="text-brand">
                    {shortId(item.id)}
                    {item.simulate ? " · practice" : ""}
                  </Link>
                </td>
                <td className="px-5 py-3 capitalize">{item.target}</td>
                <td className="px-5 py-3 font-mono">{item.branch}</td>
                <td className="px-5 py-3 font-mono">{item.commit ?? "—"}</td>
                <td className="px-5 py-3">
                  <StatusPill status={item.status} />
                </td>
                <td className="px-5 py-3">{formatDuration(item.durationMs)}</td>
                <td className="px-5 py-3 text-mute">{formatStamp(item.startedAt)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-mute" colSpan={7}>
                  {readLocalAccount().username
                    ? "No deployments match this filter."
                    : "Enter your username on Deploy to see your deploys."}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </div>
  );
}
