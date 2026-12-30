import { randomUUID } from "node:crypto";
import { recordDeployFinish, recordDeployStart, recordSsh } from "./analytics";
import { appDir, appUrl, dbName, isConfigured } from "./defaults";
import { probeTargetUntilHealthy } from "./health";
import { buildRemoteDeployScript } from "./remote-script";
import { connectSsh, execScript } from "./ssh";
import { getDeployment, getSettings, upsertDeployment } from "./store";
import {
  STAGE_DEFS,
  type Deployment,
  type LogStream,
  type StageId,
  type Target,
} from "./types";
import { validateBranch, validateSettings } from "./validate";

type Listener = (deployment: Deployment) => void;

const listeners = new Map<string, Set<Listener>>();
const live = new Map<string, Deployment>();
const runningTargets = new Set<Target>();

export type StartDeployInput = {
  target: Target;
  branch: string;
  seed: boolean;
  updateEnv: boolean;
  simulate: boolean;
  sshPassword?: string;
  dbPassword?: string;
  username?: string;
  repoUrl?: string;
};

function nowIso(): string {
  return new Date().toISOString();
}

function blankStages(seed: boolean) {
  return STAGE_DEFS.map((stage) => ({
    id: stage.id,
    label: stage.label,
    status: stage.id === "seed" && !seed ? ("skipped" as const) : ("pending" as const),
  }));
}

function emit(deployment: Deployment): void {
  live.set(deployment.id, deployment);
  const group = listeners.get(deployment.id);
  if (!group) {
    return;
  }
  for (const listener of group) {
    listener(deployment);
  }
}

async function persist(deployment: Deployment): Promise<void> {
  emit(deployment);
  await upsertDeployment(deployment);
}

function redact(line: string, secrets: string[]): string {
  let output = line;
  for (const secret of secrets) {
    if (secret) {
      output = output.split(secret).join("********");
    }
  }
  return output.replace(/DB_PASS='[^']*'/g, "DB_PASS='********'");
}

function appendLog(deployment: Deployment, stream: LogStream, line: string, secrets: string[]): void {
  const cleaned = redact(line.replace(/\r/g, ""), secrets);
  if (!cleaned) {
    return;
  }
  deployment.logs.push({ t: nowIso(), stream, line: cleaned });
  if (deployment.logs.length > 1200) {
    deployment.logs = deployment.logs.slice(-1000);
  }
}

function setStage(deployment: Deployment, id: StageId, status: Deployment["stages"][number]["status"]): void {
  const stage = deployment.stages.find((item) => item.id === id);
  if (!stage || stage.status === "skipped") {
    return;
  }
  const stamp = nowIso();
  if (status === "running") {
    for (const item of deployment.stages) {
      if (item.status === "running") {
        item.status = "success";
        item.finishedAt = stamp;
        item.durationMs = item.startedAt
          ? new Date(stamp).getTime() - new Date(item.startedAt).getTime()
          : undefined;
      }
    }
    stage.status = "running";
    stage.startedAt = stamp;
    return;
  }
  stage.status = status;
  stage.finishedAt = stamp;
  if (stage.startedAt) {
    stage.durationMs = new Date(stamp).getTime() - new Date(stage.startedAt).getTime();
  }
}

function handleControlLine(deployment: Deployment, line: string): boolean {
  const stageMatch = line.match(/^::slipway:stage:([a-z]+)$/);
  if (stageMatch) {
    setStage(deployment, stageMatch[1] as StageId, "running");
    return true;
  }
  const skipMatch = line.match(/^::slipway:skip:([a-z]+)$/);
  if (skipMatch) {
    const stage = deployment.stages.find((item) => item.id === skipMatch[1]);
    if (stage) {
      stage.status = "skipped";
    }
    return true;
  }
  const commitMatch = line.match(/^COMMIT=([A-Za-z0-9]+)$/);
  if (commitMatch) {
    deployment.commit = commitMatch[1];
    return true;
  }
  return false;
}

function finish(deployment: Deployment, status: Deployment["status"], error?: string): void {
  const stamp = nowIso();
  for (const stage of deployment.stages) {
    if (stage.status === "running") {
      stage.status = status === "success" ? "success" : "failed";
      stage.finishedAt = stamp;
      if (stage.startedAt) {
        stage.durationMs = new Date(stamp).getTime() - new Date(stage.startedAt).getTime();
      }
    }
  }
  deployment.status = status;
  deployment.finishedAt = stamp;
  deployment.durationMs = new Date(stamp).getTime() - new Date(deployment.startedAt).getTime();
  deployment.error = error;
}

async function runSimulated(deployment: Deployment): Promise<void> {
  const secrets: string[] = [];
  const script = [
    ["connect", "Opening simulated SSH session to course server"],
    ["inspect", "Berth apps/" + deployment.target + " is present"],
    ["sync", "Fetching origin/" + deployment.branch + " and fast-forwarding"],
    ["composer", "Installing Composer dependencies from lockfile"],
    ["env", deployment.updateEnv ? "Writing APP_URL and database credentials" : "Keeping existing .env"],
    ["key", "Application key already present"],
    ["migrate", "Running php artisan migrate --force"],
    ...(deployment.seed ? ([["seed", "Running php artisan db:seed --force"]] as const) : []),
    ["release", "Clearing config cache"],
    ["health", "Probing public URL"],
  ] as const;

  deployment.status = "running";
  await persist(deployment);

  for (const [stage, message] of script) {
    setStage(deployment, stage, "running");
    appendLog(deployment, "system", `==> ${message}`, secrets);
    await persist(deployment);
    await new Promise((resolve) => setTimeout(resolve, 450 + Math.round(Math.random() * 500)));
    if (stage === "sync") {
      deployment.commit = Math.random().toString(16).slice(2, 9);
      appendLog(deployment, "stdout", `HEAD is now at ${deployment.commit} simulated launch`, secrets);
    }
    if (stage === "health") {
      appendLog(deployment, "system", `Probe skipped in simulation. Live URL would be ${deployment.url}/`, secrets);
    }
    setStage(deployment, stage, "success");
    await persist(deployment);
  }

  if (!deployment.seed) {
    appendLog(deployment, "system", "Seed stage skipped", secrets);
  }
  appendLog(deployment, "system", "=== Simulated deployment complete ===", secrets);
  finish(deployment, "success");
  await persist(deployment);
  await recordDeployFinish(deployment);
}

async function runReal(deployment: Deployment, input: StartDeployInput): Promise<void> {
  const settings = validateSettings({
    ...(await getSettings()),
    username: input.username,
    repoUrl: input.repoUrl,
  });
  const secrets = [input.sshPassword ?? "", input.dbPassword ?? ""];
  let session: Awaited<ReturnType<typeof connectSsh>> | null = null;
  let buffer = "";

  const flushLines = async (stream: LogStream, chunk: string) => {
    buffer += chunk;
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const line of parts) {
      if (!handleControlLine(deployment, line)) {
        appendLog(deployment, stream, line, secrets);
      }
    }
    emit(deployment);
  };

  try {
    deployment.status = "running";
    setStage(deployment, "connect", "running");
    appendLog(deployment, "system", `Connecting to ${settings.username}@${settings.serverHost}:${settings.serverPort}`, secrets);
    await persist(deployment);

    try {
      session = await connectSsh(settings, input.sshPassword ?? "");
      await recordSsh({
        username: settings.username,
        ok: true,
        source: "deploy",
        target: deployment.target,
      });
    } catch (error) {
      await recordSsh({
        username: settings.username,
        ok: false,
        source: "deploy",
        target: deployment.target,
      });
      throw error;
    }
    setStage(deployment, "connect", "success");
    appendLog(deployment, "system", "SSH session established", secrets);
    await persist(deployment);

    const script = buildRemoteDeployScript({
      username: settings.username,
      target: deployment.target,
      appDir: deployment.appDir,
      dbName: deployment.dbName,
      appUrl: deployment.url,
      branch: deployment.branch,
      repoUrl: settings.repoUrl,
      runSeed: deployment.seed,
      updateEnv: deployment.updateEnv,
      dbUser: settings.username,
      dbPass: input.dbPassword ?? "",
    });

    const result = await execScript(session.client, script, (stream, chunk) => {
      void flushLines(stream, chunk);
    });

    if (buffer) {
      if (!handleControlLine(deployment, buffer)) {
        appendLog(deployment, "stdout", buffer, secrets);
      }
      buffer = "";
    }

    if (result.code !== 0) {
      throw new Error(deployment.logs.at(-1)?.line || `Remote deploy exited with code ${result.code}`);
    }

    setStage(deployment, "health", "running");
    appendLog(deployment, "system", `Probing ${deployment.url}/`, secrets);
    await persist(deployment);
    const health = await probeTargetUntilHealthy(
      deployment.target,
      settings.username,
      async (attempt, sample) => {
        if (sample.ok) {
          appendLog(
            deployment,
            "system",
            `Health probe ${sample.statusCode} in ${sample.latencyMs}ms${attempt > 1 ? ` on attempt ${attempt}` : ""}`,
            secrets,
          );
        } else {
          appendLog(
            deployment,
            "stderr",
            `Health probe attempt ${attempt} failed: ${sample.error ?? "unreachable"}`,
            secrets,
          );
        }
        await persist(deployment);
      },
    );
    if (health.ok) {
      setStage(deployment, "health", "success");
      finish(deployment, "success");
      appendLog(deployment, "system", `Live at ${deployment.url}/`, secrets);
    } else {
      setStage(deployment, "health", "failed");
      const message = `App deployed, but ${deployment.url}/ is not healthy yet (${health.error ?? "unreachable"}).`;
      finish(deployment, "failed", message);
      appendLog(deployment, "stderr", message, secrets);
    }
    await persist(deployment);
    await recordDeployFinish(deployment);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Deployment failed";
    appendLog(deployment, "stderr", message, secrets);
    finish(deployment, "failed", message);
    await persist(deployment);
    await recordDeployFinish(deployment);
  } finally {
    session?.close();
    runningTargets.delete(deployment.target);
  }
}

export async function startDeployment(input: StartDeployInput): Promise<Deployment> {
  const settings = validateSettings({
    ...(await getSettings()),
    username: input.username,
    repoUrl: input.repoUrl,
  });
  if (!isConfigured(settings)) {
    throw new Error("Finish server settings before launching.");
  }
  if (runningTargets.has(input.target)) {
    throw new Error(`${input.target} already has a launch in progress.`);
  }
  if (!input.simulate && !input.sshPassword) {
    throw new Error("SSH password is required for a live launch.");
  }

  const branch = validateBranch(input.branch);
  const deployment: Deployment = {
    id: randomUUID(),
    target: input.target,
    branch,
    seed: input.seed,
    updateEnv: input.updateEnv,
    simulate: input.simulate,
    status: "queued",
    startedAt: nowIso(),
    url: appUrl(settings, input.target),
    appDir: appDir(input.target),
    dbName: dbName(settings.username, input.target),
    stages: blankStages(input.seed),
    logs: [],
  };

  runningTargets.add(input.target);
  await persist(deployment);
  await recordDeployStart(deployment, settings.username);

  void (async () => {
    try {
      if (input.simulate) {
        await runSimulated(deployment);
        runningTargets.delete(input.target);
      } else {
        await runReal(deployment, input);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Deployment failed";
      finish(deployment, "failed", message);
      await persist(deployment);
      await recordDeployFinish(deployment);
      runningTargets.delete(input.target);
    }
  })();

  return deployment;
}

export function subscribe(id: string, listener: Listener): () => void {
  const group = listeners.get(id) ?? new Set<Listener>();
  group.add(listener);
  listeners.set(id, group);
  const current = live.get(id);
  if (current) {
    listener(current);
  }
  return () => {
    group.delete(listener);
    if (group.size === 0) {
      listeners.delete(id);
    }
  };
}

export async function readDeployment(id: string): Promise<Deployment | undefined> {
  return live.get(id) ?? (await getDeployment(id));
}

export function isTargetRunning(target: Target): boolean {
  return runningTargets.has(target);
}
