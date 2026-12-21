import { belongsToUsername } from "@/lib/account-scope";
import { listGitHubBranches } from "@/lib/github";
import { storeErrorResponse } from "@/lib/http";
import { listDeployments } from "@/lib/store";
import { TARGETS, type Target } from "@/lib/types";
import { validateRepoUrl, validateUsername } from "@/lib/validate";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const username = validateUsername(url.searchParams.get("username") ?? "");
    const repoUrl = validateRepoUrl(url.searchParams.get("repoUrl") ?? "");
    const [{ repo, branches }, deployments] = await Promise.all([
      listGitHubBranches(repoUrl),
      listDeployments(),
    ]);
    const mine = deployments.filter((item) => belongsToUsername(item, username));
    const live = TARGETS.map((target: Target) => {
      const lastSuccess = mine.find((item) => item.target === target && item.status === "success");
      return {
        target,
        branch: lastSuccess?.branch,
        commit: lastSuccess?.commit,
      };
    });

    return Response.json({
      repo: `${repo.owner}/${repo.repo}`,
      checkedAt: new Date().toISOString(),
      branches,
      live,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not check GitHub for changes.";
    const status = message.includes("Username") || message.includes("Repository") || message.includes("GitHub")
      ? 400
      : 500;
    if (message.includes("Supabase")) {
      return storeErrorResponse(error, "Could not check GitHub for changes.");
    }
    return Response.json({ error: message }, { status });
  }
}
