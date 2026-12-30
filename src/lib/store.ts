import { DEFAULT_SETTINGS } from "./defaults";
import { getSupabase } from "./supabase";
import type {
  AdminCredential,
  AdminState,
  AnalyticsEvent,
  Deployment,
  HealthSample,
  Settings,
  StoreData,
} from "./types";

const STORE_ID = "default";

let writeChain: Promise<void> = Promise.resolve();

function emptyAdmin(): AdminState {
  return { credentials: [] };
}

function emptyStore(): StoreData {
  return {
    settings: { ...DEFAULT_SETTINGS },
    deployments: [],
    health: [],
    events: [],
    admin: emptyAdmin(),
  };
}

function asStore(payload: unknown): StoreData {
  const parsed = (payload ?? {}) as Partial<StoreData>;
  return {
    settings: {
      ...DEFAULT_SETTINGS,
      ...parsed.settings,
      username: "",
      repoUrl: "",
    },
    deployments: ((parsed.deployments ?? []) as Array<Deployment & { demo?: boolean }>).filter(
      (item) => !item.demo,
    ),
    health: parsed.health ?? [],
    events: Array.isArray(parsed.events) ? parsed.events : [],
    admin: {
      credentials: Array.isArray(parsed.admin?.credentials) ? parsed.admin.credentials : [],
    },
  };
}

async function readStore(): Promise<StoreData> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from("slipway_store")
    .select("payload")
    .eq("id", STORE_ID)
    .maybeSingle();

  if (error) {
    throw new Error(`Could not read Slipway data from Supabase: ${error.message}`);
  }
  if (!data) {
    return emptyStore();
  }
  return asStore(data.payload);
}

async function persist(data: StoreData): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from("slipway_store").upsert({
    id: STORE_ID,
    payload: data,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw new Error(`Could not save Slipway data to Supabase: ${error.message}`);
  }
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
    store.settings = {
      ...settings,
      username: "",
      repoUrl: "",
    };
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

export async function listEvents(): Promise<AnalyticsEvent[]> {
  const store = await readStore();
  return store.events;
}

export async function appendEvent(event: AnalyticsEvent): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    store.events = [event, ...store.events].slice(0, 8000);
    await persist(store);
  });
}

export async function getAdmin(): Promise<AdminState> {
  const store = await readStore();
  return store.admin;
}

export async function saveAdminCredential(credential: AdminCredential): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    const index = store.admin.credentials.findIndex((item) => item.id === credential.id);
    if (index === -1) {
      store.admin.credentials.push(credential);
    } else {
      store.admin.credentials[index] = credential;
    }
    await persist(store);
  });
}

export async function updateAdminCounter(id: string, counter: number): Promise<void> {
  await enqueue(async () => {
    const store = await readStore();
    const credential = store.admin.credentials.find((item) => item.id === id);
    if (credential) {
      credential.counter = counter;
      await persist(store);
    }
  });
}

export function publicDeployment(deployment: Deployment): Deployment {
  return {
    ...deployment,
    logs: deployment.logs.slice(-800),
  };
}
