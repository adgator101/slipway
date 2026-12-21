import type { Deployment, HealthSample } from "./types";

export function deploymentUsername(deployment: Pick<Deployment, "url" | "dbName">): string {
  const fromUrl = deployment.url.match(/\/~([^/]+)\//);
  if (fromUrl?.[1]) {
    return fromUrl[1];
  }
  const fromDb = deployment.dbName.match(/^(.+)_(workshop|coursework)$/);
  return fromDb?.[1] ?? "";
}

export function belongsToUsername(
  deployment: Pick<Deployment, "url" | "dbName">,
  username: string,
): boolean {
  const account = username.trim();
  return Boolean(account) && deploymentUsername(deployment) === account;
}

export function healthBelongsToUsername(sample: HealthSample, username: string): boolean {
  const account = username.trim();
  return Boolean(account) && sample.url.includes(`/~${account}/`);
}
