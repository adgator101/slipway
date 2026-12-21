import type { Settings, Target } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  serverHost: "103.41.173.236",
  serverPort: "50333",
  username: "",
  repoUrl: "",
  baseDomain: "https://advfullstack-student.bicnepal.edu.np",
  onboarded: false,
};

export function appDir(target: Target): string {
  return `apps/${target}`;
}

export function dbName(username: string, target: Target): string {
  return `${username}_${target}`;
}

export function appUrl(settings: Settings, target: Target): string {
  const base = settings.baseDomain.replace(/\/$/, "");
  return `${base}/~${settings.username}/${target}`;
}

export function isConfigured(settings: Settings): boolean {
  return Boolean(
    settings.serverHost &&
      settings.serverPort &&
      settings.username &&
      settings.repoUrl &&
      settings.baseDomain,
  );
}
