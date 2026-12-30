"use client";

import { DeploymentList } from "@/components/deployment-list";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { readLocalAccount } from "@/lib/local-account";
import type { Deployment, Target } from "@/lib/types";

export function DeploymentsPage() {
  const [deployments, setDeployments] = useState<Deployment[] | null>(null);
  const [filter, setFilter] = useState<"all" | Target>("all");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const username = readLocalAccount().username;
    const query = username ? `?username=${encodeURIComponent(username)}` : "";
    void api<{ deployments: Deployment[] }>(`/api/deployments${query}`)
      .then((data) => setDeployments(data.deployments))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load history."));
  }, []);

  const rows = deployments?.filter((item) => filter === "all" || item.target === filter);

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Deployments</h1>
          <p className="mt-2 text-mute">Review past deployments, practice runs, and logs.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(["all", "workshop", "coursework"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={filter === item}
              onClick={() => setFilter(item)}
              className={`btn capitalize ${filter === item ? "btn-primary" : "btn-secondary"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </section>

      {error ? (
        <p role="alert" className="text-fail">
          {error}
        </p>
      ) : !rows ? (
        <p className="text-mute">Loading history…</p>
      ) : (
        <section className="panel overflow-hidden" aria-label="Deployment history">
          <DeploymentList
            rows={rows}
            empty={
              readLocalAccount().username
                ? filter === "all"
                  ? "Your first deployment will appear here."
                  : "No deployments match this environment."
                : "Set up your account to see your deployment history."
            }
          />
        </section>
      )}
    </div>
  );
}
