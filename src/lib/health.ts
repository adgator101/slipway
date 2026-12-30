import { appUrl } from "./defaults";
import { appendHealth, getSettings, listHealth } from "./store";
import { TARGETS, type HealthSample, type Target } from "./types";

const PROBE_TIMEOUT_MS = 8000;
const RETRY_ATTEMPTS = 6;
const RETRY_DELAY_MS = 2000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function describeProbeFailure(statusCode?: number, error?: string): string {
  if (statusCode) {
    return `HTTP ${statusCode}`;
  }
  if (error?.toLowerCase().includes("abort")) {
    return "timed out";
  }
  return error || "unreachable";
}

async function probeUrl(url: string): Promise<Omit<HealthSample, "target" | "url" | "checkedAt">> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
      headers: { "User-Agent": "Slipway-Health/1.0" },
    });
    const ok = response.status >= 200 && response.status < 400;
    return {
      ok,
      statusCode: response.status,
      latencyMs: Date.now() - started,
      error: ok ? undefined : describeProbeFailure(response.status),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Probe failed";
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: describeProbeFailure(undefined, message),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function probeTarget(target: Target, username?: string): Promise<HealthSample> {
  const settings = await getSettings();
  const account = username?.trim() || settings.username;
  const url = `${appUrl({ ...settings, username: account }, target)}/`;
  const result = account
    ? await probeUrl(url)
    : { ok: false, error: "Username is not configured yet." };
  return {
    target,
    url,
    checkedAt: new Date().toISOString(),
    ...result,
  };
}

export async function probeTargetUntilHealthy(
  target: Target,
  username: string,
  onAttempt?: (attempt: number, sample: HealthSample) => void | Promise<void>,
): Promise<HealthSample> {
  let last = await probeTarget(target, username);
  await onAttempt?.(1, last);
  for (let attempt = 2; attempt <= RETRY_ATTEMPTS && !last.ok; attempt += 1) {
    await sleep(RETRY_DELAY_MS);
    last = await probeTarget(target, username);
    await onAttempt?.(attempt, last);
  }
  await appendHealth([last]);
  return last;
}

export async function probeAll(force = false, username?: string): Promise<HealthSample[]> {
  const existing = await listHealth();
  const newest = existing[0];
  if (!force && newest && Date.now() - new Date(newest.checkedAt).getTime() < 30_000) {
    return existing;
  }
  const samples = await Promise.all(TARGETS.map((target) => probeTarget(target, username)));
  await appendHealth(samples);
  return [...samples, ...existing].slice(0, 240);
}
