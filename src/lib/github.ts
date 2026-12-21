export type GitHubRepo = {
  owner: string;
  repo: string;
};

export type GitHubBranch = {
  name: string;
  sha: string;
  shortSha: string;
};

type CacheEntry = {
  at: number;
  branches: GitHubBranch[];
};

const CACHE_MS = 60_000;
const cache = new Map<string, CacheEntry>();

export function parseGitHubRepo(repoUrl: string): GitHubRepo {
  let parsed: URL;
  try {
    parsed = new URL(repoUrl.trim());
  } catch {
    throw new Error("Repository URL must be a GitHub HTTPS URL.");
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "github.com") {
    throw new Error("Change detection works with GitHub HTTPS repository URLs.");
  }
  const parts = parsed.pathname.replace(/\.git$/i, "").split("/").filter(Boolean);
  if (parts.length < 2) {
    throw new Error("Repository URL must include the GitHub owner and repository name.");
  }
  return { owner: parts[0], repo: parts[1] };
}

function githubHeaders(): HeadersInit {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "Slipway-CD",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const token = process.env.GITHUB_TOKEN?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export async function listGitHubBranches(repoUrl: string): Promise<{
  repo: GitHubRepo;
  branches: GitHubBranch[];
}> {
  const repo = parseGitHubRepo(repoUrl);
  const key = `${repo.owner}/${repo.repo}`.toLowerCase();
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_MS) {
    return { repo, branches: cached.branches };
  }

  const branches: GitHubBranch[] = [];
  for (let page = 1; page <= 3; page += 1) {
    const response = await fetch(
      `https://api.github.com/repos/${encodeURIComponent(repo.owner)}/${encodeURIComponent(repo.repo)}/branches?per_page=100&page=${page}`,
      { headers: githubHeaders(), cache: "no-store" },
    );
    if (response.status === 404) {
      throw new Error("GitHub could not find that repository. Private repos need a GITHUB_TOKEN on the server.");
    }
    if (response.status === 403) {
      throw new Error("GitHub rate-limited the branch check. Try again in a minute.");
    }
    if (!response.ok) {
      throw new Error(`GitHub branch check failed (${response.status}).`);
    }
    const payload = (await response.json()) as Array<{ name?: string; commit?: { sha?: string } }>;
    for (const item of payload) {
      const name = String(item.name ?? "").trim();
      const sha = String(item.commit?.sha ?? "").trim();
      if (!name || !sha) {
        continue;
      }
      branches.push({ name, sha, shortSha: sha.slice(0, 7) });
    }
    if (payload.length < 100) {
      break;
    }
  }

  cache.set(key, { at: Date.now(), branches });
  return { repo, branches };
}
