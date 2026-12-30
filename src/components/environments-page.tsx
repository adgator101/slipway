"use client";

import { RefreshCw } from "lucide-react";
import { useState } from "react";
import { useConsole } from "@/components/console-context";
import { EnvironmentCard } from "@/components/environment-card";

export function EnvironmentsPage() {
  const { overview, error, refresh } = useConsole();
  const [checking, setChecking] = useState(false);

  if (!overview) {
    return error ? (
      <p role="alert" className="text-fail">
        {error}
      </p>
    ) : (
      <p className="text-sm text-mute">Loading environments…</p>
    );
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
        <div>
          <h1 className="font-display text-3xl md:text-4xl">Environments</h1>
          <p className="mt-1 text-mute">Each environment has its own folder, database, and public URL.</p>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={checking || !overview.settings.username}
          onClick={async () => {
            setChecking(true);
            await refresh(true);
            setChecking(false);
          }}
        >
          <RefreshCw size={16} className={checking ? "animate-spin" : ""} />{" "}
          {checking ? "Checking…" : "Check sites"}
        </button>
      </section>
      {error && (
        <p role="alert" className="text-fail">
          {error}
        </p>
      )}
      <section className="grid gap-5 md:grid-cols-2" aria-label="Site details">
        {overview.environments.map((env) => (
          <EnvironmentCard key={env.target} env={env} hasAccount={Boolean(overview.settings.username)} detailed />
        ))}
      </section>
    </div>
  );
}
