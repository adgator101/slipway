import type { GitHubBranch } from "@/lib/github";
import type { Target } from "@/lib/types";

export function commitsMatch(deployed: string | undefined, remoteSha: string): boolean {
  const local = (deployed ?? "").trim().toLowerCase();
  const remote = remoteSha.trim().toLowerCase();
  if (!local || !remote) {
    return false;
  }
  return local === remote || remote.startsWith(local) || local.startsWith(remote);
}

export type LiveTarget = {
  target: Target;
  branch?: string;
  commit?: string;
};

export type ChangeSuggestion = {
  id: string;
  kind: "commits" | "branch";
  branch: string;
  commit: string;
  targets: Target[];
  title: string;
  detail: string;
};

const SEEN_PREFIX = "slipway-seen-branches:";
const DISMISS_PREFIX = "slipway-dismissed-changes:";

function seenKey(repoUrl: string): string {
  return `${SEEN_PREFIX}${repoUrl.trim().toLowerCase()}`;
}

function dismissKey(repoUrl: string): string {
  return `${DISMISS_PREFIX}${repoUrl.trim().toLowerCase()}`;
}

export function readSeenBranches(repoUrl: string): string[] | null {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(seenKey(repoUrl));
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : null;
  } catch {
    return null;
  }
}

export function writeSeenBranches(repoUrl: string, branches: string[]): void {
  if (typeof window === "undefined") {
    return;
  }
  const unique = [...new Set(branches.map((item) => item.trim()).filter(Boolean))].sort();
  window.localStorage.setItem(seenKey(repoUrl), JSON.stringify(unique));
}

export function rememberSeenBranches(repoUrl: string, branches: string[]): void {
  const current = readSeenBranches(repoUrl) ?? [];
  writeSeenBranches(repoUrl, [...current, ...branches]);
}

export function readDismissedChanges(repoUrl: string): string[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(dismissKey(repoUrl));
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : [];
  } catch {
    return [];
  }
}

export function dismissChange(repoUrl: string, id: string): void {
  if (typeof window === "undefined") {
    return;
  }
  const next = [...new Set([...readDismissedChanges(repoUrl), id])];
  window.localStorage.setItem(dismissKey(repoUrl), JSON.stringify(next));
}

export function buildChangeSuggestions(
  branches: GitHubBranch[],
  live: LiveTarget[],
  seen: string[] | null,
): ChangeSuggestion[] {
  const byName = new Map(branches.map((branch) => [branch.name, branch]));
  const suggestions: ChangeSuggestion[] = [];
  const covered = new Set<string>();

  for (const env of live) {
    if (!env.branch) {
      continue;
    }
    const remote = byName.get(env.branch);
    if (!remote || commitsMatch(env.commit, remote.sha)) {
      continue;
    }
    suggestions.push({
      id: `commits:${env.target}:${remote.name}:${remote.shortSha}`,
      kind: "commits",
      branch: remote.name,
      commit: remote.shortSha,
      targets: [env.target],
      title: `${remote.name} has new commits`,
      detail: `${env.target} is live at ${env.commit ?? "unknown"}, GitHub is at ${remote.shortSha}.`,
    });
    covered.add(`${env.target}:${remote.name}`);
  }

  if (seen) {
    const known = new Set(seen);
    for (const branch of branches) {
      if (known.has(branch.name)) {
        continue;
      }
      const targets = live
        .filter((env) => !(env.branch === branch.name && commitsMatch(env.commit, branch.sha)))
        .map((env) => env.target);
      const usable = targets.length > 0 ? targets : live.map((env) => env.target);
      if (usable.every((target) => covered.has(`${target}:${branch.name}`))) {
        continue;
      }
      suggestions.push({
        id: `branch:${branch.name}:${branch.shortSha}`,
        kind: "branch",
        branch: branch.name,
        commit: branch.shortSha,
        targets: usable,
        title: `New branch ${branch.name}`,
        detail: `GitHub now has ${branch.name} at ${branch.shortSha}. Deploy it when you are ready.`,
      });
    }
  }

  return suggestions;
}
