"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useConsole } from "@/components/console-context";
import { Pipeline } from "@/components/pipeline";
import { api } from "@/lib/client";
import { readLocalAccount } from "@/lib/local-account";
import { STAGE_DEFS, type Deployment, type Target } from "@/lib/types";

export function LaunchPage() {
  const router = useRouter();
  const params = useSearchParams();
  const { overview } = useConsole();
  const initialTarget = params.get("target") === "coursework" ? "coursework" : "workshop";

  const [target, setTarget] = useState<Target>(initialTarget);
  const [branch, setBranch] = useState("main");
  const [seed, setSeed] = useState(false);
  const [updateEnv, setUpdateEnv] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const [sshPassword, setSshPassword] = useState("");
  const [dbPassword, setDbPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const env = overview?.environments.find((item) => item.target === target);
  const previewStages = useMemo(
    () =>
      STAGE_DEFS.map((stage) => ({
        ...stage,
        status: stage.id === "seed" && !seed ? ("skipped" as const) : ("pending" as const),
      })),
    [seed],
  );

  async function launch() {
    setBusy(true);
    setError(null);
    try {
      const account = readLocalAccount();
      const result = await api<{ deployment: Deployment }>("/api/deployments", {
        method: "POST",
        body: JSON.stringify({
          target,
          branch,
          seed,
          updateEnv,
          simulate,
          sshPassword,
          dbPassword: dbPassword || sshPassword,
          username: account.username,
          repoUrl: account.repoUrl,
        }),
      });
      router.push(`/deployments/${result.deployment.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deploy failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Deploy</h1>
        <p className="mt-2 max-w-2xl text-mute">
          Choose an environment and branch. Slipway connects to the college server, pulls that branch from GitHub,
          installs dependencies, runs migrations, and checks the public URL.
        </p>
      </section>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-5">
          <h2 className="font-display text-2xl">Deploy details</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(["workshop", "coursework"] as Target[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTarget(item)}
                className={`rounded-lg border px-3 py-3 text-left capitalize ${
                  target === item ? "border-brand bg-brand/5 font-semibold" : "border-line text-mute"
                }`}
              >
                {item}
              </button>
            ))}
          </div>

          <label className="mt-4 block text-sm font-medium">
            Branch
            <input
              value={branch}
              onChange={(event) => setBranch(event.target.value)}
              className="field font-mono"
            />
          </label>

          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={seed} onChange={(event) => setSeed(event.target.checked)} />
            Run database seeders after migrate
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={updateEnv} onChange={(event) => setUpdateEnv(event.target.checked)} />
            Update APP_URL and database credentials in .env
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={simulate} onChange={(event) => setSimulate(event.target.checked)} />
            Practice run without connecting to the server
          </label>

          {!simulate ? (
            <>
              <label className="mt-4 block text-sm font-medium">
                Server password
                <input
                  type="password"
                  value={sshPassword}
                  onChange={(event) => setSshPassword(event.target.value)}
                  className="field"
                  autoComplete="off"
                />
              </label>
              <label className="mt-3 block text-sm font-medium">
                Database password
                <input
                  type="password"
                  value={dbPassword}
                  onChange={(event) => setDbPassword(event.target.value)}
                  placeholder="Leave blank to reuse the server password"
                  className="field"
                  autoComplete="off"
                />
              </label>
              <p className="mt-2 text-sm text-mute">Passwords are used for this deploy only. They are not saved.</p>
            </>
          ) : null}

          {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}

          <button
            type="button"
            disabled={busy || !overview?.configured}
            onClick={() => void launch()}
            className="btn btn-primary mt-5 w-full"
          >
            {busy ? "Starting deploy…" : simulate ? "Run practice deploy" : `Deploy ${target}`}
          </button>
          {!overview?.configured ? (
            <p className="mt-2 text-sm text-warn">Save settings before a real deploy.</p>
          ) : null}
        </section>

        <section className="panel p-5">
          <h2 className="font-display text-2xl">What will happen</h2>
          <div className="mt-4">
            <Pipeline stages={previewStages} />
          </div>
          <dl className="mt-5 grid gap-3 text-sm md:grid-cols-2">
            <Plan label="Server" value={overview?.configured ? `${overview.settings.username}@${overview.settings.serverHost}` : "Not configured"} />
            <Plan label="Folder" value={env?.appDir ?? `apps/${target}`} />
            <Plan label="Database" value={env?.dbName ?? "—"} />
            <Plan label="Public URL" value={env?.url ?? "—"} />
            <Plan label="Currently live" value={env?.lastSuccess ? `${env.lastSuccess.branch} @ ${env.lastSuccess.commit ?? "unknown"}` : "No successful deploy yet"} />
            <Plan label="Site status" value={env?.health ? `${env.health.ok ? "Online" : "Offline"} · ${env.health.statusCode ?? "—"}` : "Unknown"} />
          </dl>
        </section>
      </div>
    </div>
  );
}

function Plan({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-sm text-mute">{label}</dt>
      <dd className="mt-1 break-all">{value}</dd>
    </div>
  );
}
