import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { DEFAULT_SETTINGS } from "./defaults";
import type { Deployment, HealthSample, Settings, StoreData } from "./types";

const DATA_DIR = process.env.SLIPWAY_DATA_DIR || path.join(process.cwd(), ".data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

let writeChain: Promise<void> = Promise.resolve();
let cache: StoreData | null = null;

function emptyStore(): StoreData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    deployments: [],
    health: [],
  };
}

async function readStore(): Promise<StoreData> {
  if (cache) {
    return cache;
  }
  try {
    const raw = await readFile(STORE_FILE, "utf8");
    const parsed = JSON.parse(raw) as StoreData;
    cache = {
      settings: { ...DEFAULT_SETTINGS, ...parsed.settings },
      deployments: parsed.deployments ?? [],
      health: parsed.health ?? [],
    };
    return cache;
  } catch {
    cache = emptyStore();
    return cache;
  }
}

async function persist(data: StoreData): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  await writeFile(STORE_FILE, JSON.stringify(data, null, 2), "utf8");
  cache = data;
}

function enqueue<T>(work: () => Promise<T>): Promise<T> {
  const run = writeChain.then(work, work);
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function getStore(): Promise<StoreData> {
  return readStore();
}

export async function getSettings(): Promise<Settings> {
  const store = await readStore();
  return store.settings;
}

export async function saveSettings(settings: Settings): Promise<Settings> {
  return enqueue(async () => {
    const store = await readStore();
    store.settings = settings;
    await persist(store);
    return store.settings;
  });
}

export async function listDeployments(): Promise<Deployment[]> {
  const store = await readStore();
  return [...store.deployments].sort(
    (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
  );
}

export async function getDeployment(id: string): Promise<Deployment | undefined> {
  const store = await readStore();
  return store.deployments.find((item) => item.id === id);
}

export async function upsertDeployment(deployment: Deployment): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    const index = store.deployments.findIndex((item) => item.id === deployment.id);
    if (index === -1) {
      store.deployments.unshift(deployment);
    } else {
      store.deployments[index] = deployment;
    }
    store.deployments = store.deployments.slice(0, 200);
    await persist(store);
  });
}

export async function replaceDeployments(deployments: Deployment[]): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    store.deployments = deployments;
    await persist(store);
  });
}

export async function listHealth(): Promise<HealthSample[]> {
  const store = await readStore();
  return store.health;
}

export async function appendHealth(samples: HealthSample[]): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    store.health = [...samples, ...store.health].slice(0, 240);
    await persist(store);
  });
}

export async function clearDemoData(): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    store.deployments = store.deployments.filter((item) => !item.demo);
    await persist(store);
  });
}

export function publicDeployment(deployment: Deployment): Deployment {
  return {
    ...deployment,
    logs: deployment.logs.slice(-800),
  };
}
