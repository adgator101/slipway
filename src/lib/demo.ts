import { randomUUID } from "node:crypto";
import { appDir, appUrl, dbName } from "./defaults";
import { getSettings, listDeployments, replaceDeployments } from "./store";
import { STAGE_DEFS, type Deployment, type Stage, type Target } from "./types";

function stagesFor(seed: boolean, failedAt?: Stage["id"]): Stage[] {
  let failed = false;
  return STAGE_DEFS.map((stage, index) => {
    if (stage.id === "seed" && !seed) {
      return { ...stage, status: "skipped" as const };
    }
    if (failed) {
      return { ...stage, status: "pending" as const };
    }
    if (failedAt === stage.id) {
      failed = true;
      return {
        ...stage,
        status: "failed" as const,
        durationMs: 1800 + index * 220,
      };
    }
    return {
      ...stage,
      status: "success" as const,
      durationMs: 700 + index * 380 + (stage.id === "composer" ? 8200 : 0),
    };
  });
}

function makeDemo(options: {
  target: Target;
  branch: string;
  hoursAgo: number;
  status: "success" | "failed";
  durationMs: number;
  seed?: boolean;
  username: string;
  url: string;
  error?: string;
}): Deployment {
  const started = new Date(Date.now() - options.hoursAgo * 60 * 60 * 1000);
  const finished = new Date(started.getTime() + options.durationMs);
  const seed = Boolean(options.seed);
  return {
    id: randomUUID(),
    target: options.target,
    branch: options.branch,
    seed,
    updateEnv: false,
    simulate: true,
    demo: true,
    status: options.status,
    startedAt: started.toISOString(),
    finishedAt: finished.toISOString(),
    durationMs: options.durationMs,
    url: options.url,
    appDir: appDir(options.target),
    dbName: dbName(options.username || "student", options.target),
    commit: Math.random().toString(16).slice(2, 9),
    stages: stagesFor(seed, options.status === "failed" ? "migrate" : undefined),
    logs: [
      { t: started.toISOString(), stream: "system", line: "Sample activity loaded for the Slipway console." },
      {
        t: finished.toISOString(),
        stream: options.status === "failed" ? "stderr" : "system",
        line: options.error ?? `=== Deployment complete! ===`,
      },
    ],
    error: options.error,
  };
}

export async function loadDemoFleet(): Promise<Deployment[]> {
  const settings = await getSettings();
  const username = settings.username || "student";
  const existing = (await listDeployments()).filter((item) => !item.demo);
  const workshopUrl = appUrl({ ...settings, username }, "workshop");
  const courseworkUrl = appUrl({ ...settings, username }, "coursework");

  const demo: Deployment[] = [
    makeDemo({ target: "workshop", branch: "Workshop6", hoursAgo: 2, status: "success", durationMs: 48200, username, url: workshopUrl }),
    makeDemo({ target: "coursework", branch: "main", hoursAgo: 6, status: "success", durationMs: 51340, username, url: courseworkUrl }),
    makeDemo({ target: "workshop", branch: "Workshop6", hoursAgo: 11, status: "failed", durationMs: 22100, username, url: workshopUrl, error: "SQLSTATE: migration failed on 2026_12_12_000000_create_posts_table" }),
    makeDemo({ target: "workshop", branch: "Workshop6", hoursAgo: 12, status: "success", durationMs: 46780, seed: true, username, url: workshopUrl }),
    makeDemo({ target: "coursework", branch: "main", hoursAgo: 28, status: "success", durationMs: 53910, username, url: courseworkUrl }),
    makeDemo({ target: "workshop", branch: "Workshop5", hoursAgo: 36, status: "success", durationMs: 44120, username, url: workshopUrl }),
    makeDemo({ target: "workshop", branch: "Workshop5", hoursAgo: 50, status: "failed", durationMs: 9800, username, url: workshopUrl, error: "Directory apps/workshop is not a git repository yet." }),
    makeDemo({ target: "coursework", branch: "main", hoursAgo: 54, status: "success", durationMs: 57200, username, url: courseworkUrl }),
    makeDemo({ target: "workshop", branch: "Workshop5", hoursAgo: 73, status: "success", durationMs: 49880, username, url: workshopUrl }),
    makeDemo({ target: "coursework", branch: "draft", hoursAgo: 80, status: "failed", durationMs: 6400, username, url: courseworkUrl, error: "fatal: couldn't find remote ref draft" }),
    makeDemo({ target: "workshop", branch: "Workshop4", hoursAgo: 96, status: "success", durationMs: 45550, username, url: workshopUrl }),
    makeDemo({ target: "coursework", branch: "main", hoursAgo: 120, status: "success", durationMs: 52110, username, url: courseworkUrl }),
  ];

  const merged = [...existing, ...demo].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );
  await replaceDeployments(merged);
  return merged;
}
