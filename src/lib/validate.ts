import type { Settings, Target } from "./types";

const USERNAME_RE = /^[a-z_][a-z0-9_-]{0,31}$/i;
const HOST_RE = /^[a-z0-9.-]+$/i;
const BRANCH_RE = /^[A-Za-z0-9._/-]+$/;
const REPO_RE = /^https:\/\/[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+$/;

export function assertTarget(value: string): Target {
  if (value === "workshop" || value === "coursework") {
    return value;
  }
  throw new Error("Target must be workshop or coursework.");
}

export function validateUsername(value: unknown): string {
  const username = String(value ?? "").trim();
  if (!USERNAME_RE.test(username)) {
    throw new Error("Username must be a simple server account name.");
  }
  return username;
}

export function validateRepoUrl(value: unknown): string {
  const repoUrl = String(value ?? "").trim();
  if (!REPO_RE.test(repoUrl)) {
    throw new Error("Repository URL must be an HTTPS Git URL.");
  }
  return repoUrl;
}

export function validateSharedSettings(input: Partial<Settings>): Omit<Settings, "username" | "repoUrl"> {
  const serverHost = String(input.serverHost ?? "").trim();
  const serverPort = String(input.serverPort ?? "").trim();
  const baseDomain = String(input.baseDomain ?? "").trim().replace(/\/$/, "");

  if (!HOST_RE.test(serverHost)) {
    throw new Error("Server host looks invalid.");
  }
  const port = Number(serverPort);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SSH port must be a number between 1 and 65535.");
  }
  if (!/^https?:\/\/.+/i.test(baseDomain)) {
    throw new Error("Base domain must start with http:// or https://.");
  }

  return {
    serverHost,
    serverPort,
    baseDomain,
    onboarded: Boolean(input.onboarded),
  };
}

export function validateSettings(input: Partial<Settings>): Settings {
  return {
    ...validateSharedSettings(input),
    username: validateUsername(input.username),
    repoUrl: validateRepoUrl(input.repoUrl),
  };
}

export function validateBranch(branch: string): string {
  const value = branch.trim();
  if (!BRANCH_RE.test(value)) {
    throw new Error("Branch name contains unsupported characters.");
  }
  return value;
}

export function bashQuote(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}
