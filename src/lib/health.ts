import { appUrl } from "./defaults";
import { appendHealth, getSettings, listHealth } from "./store";
import { TARGETS, type HealthSample, type Target } from "./types";

async function probeUrl(url: string): Promise<Omit<HealthSample, "target" | "url" | "checkedAt">> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      cache: "no-store",
      headers: { "User-Agent": "Slipway-Health/1.0" },
    });
    return {
      ok: response.status >= 200 && response.status < 400,
      statusCode: response.status,
      latencyMs: Date.now() - started,
    };
  } catch (error) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: error instanceof Error ? error.message : "Probe failed",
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
