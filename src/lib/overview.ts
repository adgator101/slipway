import { belongsToUsername, healthBelongsToUsername } from "./account-scope";
import { appDir, appUrl, dbName, isConfigured } from "./defaults";
import { probeAll } from "./health";
import { computeMetrics, latestHealth } from "./metrics";
import { getSettings, listDeployments, publicDeployment } from "./store";
import { TARGETS, type EnvironmentSnapshot, type Overview } from "./types";

export async function buildOverview(probe = false, username = ""): Promise<Overview> {
  const stored = await getSettings();
  const settings = { ...stored, username: username.trim() };
  const deployments = (await listDeployments()).filter((item) =>
    belongsToUsername(item, settings.username),
  );
  const health = settings.username
    ? (await probeAll(probe, settings.username).catch(() => [])).filter((sample) =>
        healthBelongsToUsername(sample, settings.username),
      )
    : [];
  const metrics = computeMetrics(deployments, health);

  const environments: EnvironmentSnapshot[] = TARGETS.map((target) => {
    const related = deployments.filter((item) => item.target === target);
    return {
      target,
      label: target === "workshop" ? "Workshop" : "Coursework",
      appDir: appDir(target),
      dbName: settings.username ? dbName(settings.username, target) : `username_${target}`,
      url: settings.username ? appUrl(settings, target) : `${settings.baseDomain}/~username/${target}`,
      lastDeploy: related[0] ? publicDeployment(related[0]) : undefined,
      lastSuccess: related.find((item) => item.status === "success")
        ? publicDeployment(related.find((item) => item.status === "success")!)
        : undefined,
      health: latestHealth(health, target),
      running: related.find((item) => item.status === "running" || item.status === "queued"),
    };
  });

  return {
    settings,
    metrics,
    environments,
    recentDeployments: deployments.slice(0, 8).map(publicDeployment),
    activeDeployments: deployments
      .filter((item) => item.status === "running" || item.status === "queued")
      .map(publicDeployment),
    configured: isConfigured(settings),
  };
}
