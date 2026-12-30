"use client";

import { CircleHelp, GraduationCap, Hammer, Rocket } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useConsole } from "@/components/console-context";
import { Pipeline } from "@/components/pipeline";
import { api } from "@/lib/client";
import { readLocalAccount, writeLocalAccount } from "@/lib/local-account";
import { STAGE_DEFS, type Deployment, type Target } from "@/lib/types";

export function LaunchPage() {
  const params = useSearchParams();
  const { loading } = useConsole();
  const initialTarget = params.get("target") === "coursework" ? "coursework" : "workshop";
  const initialBranch = params.get("branch")?.trim() || "main";
  if (loading) return <p className="text-sm text-mute">Loading account…</p>;
  return (
    <LaunchForm
      key={JSON.stringify([initialTarget, initialBranch])}
      initialTarget={initialTarget}
      initialBranch={initialBranch}
    />
  );
}

function LaunchForm({ initialTarget, initialBranch }: { initialTarget: Target; initialBranch: string }) {
  const router = useRouter();
  const { overview, refresh } = useConsole();
  const [target, setTarget] = useState<Target>(initialTarget);
  const [branch, setBranch] = useState(initialBranch);
  const [{ username, repoUrl }, setAccount] = useState(readLocalAccount);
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

  const missing = [
    !username.trim() && "server username",
    !repoUrl.trim() && "GitHub repository",
    !branch.trim() && "branch",
    !simulate && !sshPassword && "server password",
  ].filter(Boolean);

  function rememberAccount(nextUsername: string, nextRepoUrl: string) {
    const account = { username: nextUsername, repoUrl: nextRepoUrl };
    setAccount(account);
    writeLocalAccount(account);
  }

  async function launch() {
    setBusy(true);
    setError(null);
    try {
      rememberAccount(username, repoUrl);
      await refresh(true);
      const result = await api<{ deployment: Deployment }>("/api/deployments", {
        method: "POST",
        body: JSON.stringify({
          target,
          branch,
          seed,
          updateEnv,
          simulate,
          ...(simulate ? {} : { sshPassword, dbPassword: dbPassword || sshPassword }),
          username: username.trim(),
          repoUrl: repoUrl.trim(),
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
          Choose a branch and environment, then review the steps before deploying.
        </p>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="panel p-5">
          <h2 className="font-display text-2xl">Deploy details</h2>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {(["workshop", "coursework"] as Target[]).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setTarget(item)}
                aria-pressed={target === item}
                className={`flex items-center justify-center gap-2 rounded-lg border px-2 py-3 text-sm capitalize ${
                  target === item ? "border-brand bg-brand/5 font-semibold" : "border-line text-mute"
                }`}
              >
                {item === "workshop" ? <Hammer size={17} /> : <GraduationCap size={17} />}
                {item}
              </button>
            ))}
          </div>

          <label className="mt-4 block text-sm font-medium">
            Server username
            <input
              value={username}
              onChange={(event) => {
                rememberAccount(event.target.value, repoUrl);
              }}
              onBlur={() => void refresh(true)}
              className="field font-mono"
              autoComplete="off"
            />
          </label>
          <label className="mt-3 block text-sm font-medium">
            GitHub repository URL
            <input
              value={repoUrl}
              onChange={(event) => {
                rememberAccount(username, event.target.value);
              }}
              className="field font-mono"
              autoComplete="off"
            />
          </label>
          <label className="mt-3 block text-sm font-medium">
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
          <label className="mt-3 flex cursor-pointer items-center gap-2 rounded-lg bg-raised p-3 text-sm font-medium">
            <input type="checkbox" checked={simulate} onChange={(event) => setSimulate(event.target.checked)} />
            Practice run without deploying to the server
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
              <p className="mt-2 text-sm text-mute">
                This browser remembers your username and repository. Passwords are used for this deploy only.
              </p>
            </>
          ) : null}

          {error ? <p className="mt-3 text-sm text-fail">{error}</p> : null}

          <button
            type="button"
            disabled={busy || missing.length > 0}
            onClick={() => void launch()}
            className="btn btn-primary mt-5 w-full"
          >
            <Rocket size={16} />
            {busy ? "Starting deploy…" : simulate ? "Run practice deploy" : `Deploy ${target}`}
          </button>
          {missing.length > 0 && <p className="mt-2 text-sm text-mute">Required: {missing.join(", ")}.</p>}
        </section>

        <section className="panel p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-2xl">Deployment plan</h2>
            <Link href="/how-it-works" className="btn btn-secondary">
              <CircleHelp size={16} />
              How it works?
            </Link>
          </div>
          <div className="mt-4">
            <Pipeline stages={previewStages} />
          </div>
          <dl className="mt-5 grid gap-3 text-sm md:grid-cols-2">
            <Plan
              label="Server"
              value={
                username.trim() && overview
                  ? `${username.trim()}@${overview.settings.serverHost}`
                  : "Not configured"
              }
            />
            <Plan label="Folder" value={env?.appDir ?? `apps/${target}`} />
            <Plan label="Database" value={username.trim() ? `${username.trim()}_${target}` : "—"} />
            <Plan
              label="Public URL"
              value={
                username.trim() && overview ? `${overview.settings.baseDomain}/~${username.trim()}/${target}` : "—"
              }
            />
            <Plan
              label="Currently live"
              value={
                env?.lastSuccess
                  ? `${env.lastSuccess.branch} @ ${env.lastSuccess.commit ?? "unknown"}`
                  : "No successful deploy yet"
              }
            />
            <Plan
              label="Site status"
              value={
                env?.health
                  ? `${env.health.ok ? "Online" : "Offline"} · ${env.health.statusCode ?? "—"}`
                  : "Unknown"
              }
            />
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
