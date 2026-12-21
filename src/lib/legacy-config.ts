import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { Settings } from "./types";

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed.replace(/\\ /g, " ");
}

export async function readLegacyDeployConfig(): Promise<Partial<Settings> | null> {
  const configHome = process.env.XDG_CONFIG_HOME || path.join(os.homedir(), ".config");
  const file = path.join(configHome, "laravel-deploy", "config");
  try {
    const raw = await readFile(file, "utf8");
    const values: Record<string, string> = {};
    for (const line of raw.split("\n")) {
      const match = line.match(/^([A-Z_]+)=(.*)$/);
      if (match) {
        values[match[1]] = unquote(match[2] ?? "");
      }
    }
    return {
      serverHost: values.SERVER_HOST,
      serverPort: values.SERVER_PORT,
      username: values.USERNAME,
      repoUrl: values.REPO_URL,
      baseDomain: values.BASE_DOMAIN,
    };
  } catch {
    return null;
  }
}
