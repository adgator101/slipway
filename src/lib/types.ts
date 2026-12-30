export type Target = "workshop" | "coursework";

export type DeployStatus =
  | "queued"
  | "running"
  | "success"
  | "failed"
  | "cancelled";

export type StageId =
  | "connect"
  | "inspect"
  | "sync"
  | "composer"
  | "env"
  | "key"
  | "migrate"
  | "seed"
  | "release"
  | "health";

export type StageStatus = "pending" | "running" | "success" | "failed" | "skipped";

export type LogStream = "stdout" | "stderr" | "system";

export type Settings = {
  serverHost: string;
  serverPort: string;
  username: string;
  repoUrl: string;
  baseDomain: string;
  onboarded: boolean;
};

export type Stage = {
  id: StageId;
  label: string;
  status: StageStatus;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
};

export type LogLine = {
  t: string;
  stream: LogStream;
  line: string;
};

export type Deployment = {
  id: string;
  target: Target;
  branch: string;
  seed: boolean;
  updateEnv: boolean;
  simulate: boolean;
  status: DeployStatus;
  startedAt: string;
  finishedAt?: string;
  durationMs?: number;
  url: string;
  appDir: string;
  dbName: string;
  commit?: string;
  stages: Stage[];
  logs: LogLine[];
  error?: string;
};

export type HealthSample = {
  target: Target;
  url: string;
  ok: boolean;
  statusCode?: number;
  latencyMs?: number;
  checkedAt: string;
  error?: string;
};

export type AnalyticsKind = "visit" | "deploy_start" | "deploy_finish" | "ssh";

export type AnalyticsEvent = {
  id: string;
  kind: AnalyticsKind;
  at: string;
  visitorId?: string;
  path?: string;
  username?: string;
  target?: Target;
  ok?: boolean;
  status?: DeployStatus;
  source?: "deploy" | "test";
  simulate?: boolean;
};

export type AdminCredential = {
  id: string;
  publicKey: string;
  counter: number;
  transports?: string[];
  createdAt: string;
};

export type AdminState = {
  credentials: AdminCredential[];
};

export type StoreData = {
  settings: Settings;
  deployments: Deployment[];
  health: HealthSample[];
  events: AnalyticsEvent[];
  admin: AdminState;
};

export type AdminRangeKey = "today" | "7d" | "14d";

export type AdminBreakdown = {
  visitors: number;
  pageViews: number;
  deploys: number;
  deploySuccess: number;
  deployFailed: number;
  deployers: number;
  ssh: number;
  sshOk: number;
  sshFailed: number;
  sshTests: number;
  pages: { path: string; views: number; visitors: number }[];
  topDeployers: {
    username: string;
    deploys: number;
    successes: number;
    failures: number;
    lastAt: string;
  }[];
  byTarget: Record<Target, { deploys: number; successes: number; failures: number }>;
  previous: { visitors: number; pageViews: number; deploys: number; ssh: number } | null;
};

export type AdminAnalytics = {
  generatedAt: string;
  timezone: string;
  visitorsToday: number;
  visitors7Days: number;
  visitors14Days: number;
  visitorsYesterday: number;
  pageViewsToday: number;
  pageViews7Days: number;
  pageViews14Days: number;
  pageViewsYesterday: number;
  deploysToday: number;
  deploys7Days: number;
  deploys14Days: number;
  deploysYesterday: number;
  deploySuccessToday: number;
  deployFailedToday: number;
  deploySuccess14Days: number;
  deployFailed14Days: number;
  deployersToday: number;
  deployers7Days: number;
  deployers14Days: number;
  sshToday: number;
  ssh7Days: number;
  ssh14Days: number;
  sshYesterday: number;
  sshOkToday: number;
  sshFailedToday: number;
  sshOk14Days: number;
  sshFailed14Days: number;
  sshTestsToday: number;
  peakHourToday: number | null;
  peakHourTodayCount: number;
  peakHourAllTime: number | null;
  peakHourAllTimeCount: number;
  hourlyToday: { hour: number; visits: number; deploys: number; ssh: number }[];
  hourlyWeek: { hour: number; visits: number; deploys: number; ssh: number }[];
  hourlyFortnight: { hour: number; visits: number; deploys: number; ssh: number }[];
  daily: {
    date: string;
    visitors: number;
    visits: number;
    deploys: number;
    deploySuccess: number;
    deployFailed: number;
    ssh: number;
    sshOk: number;
  }[];
  pages: { path: string; views: number; visitors: number }[];
  deployers: {
    username: string;
    deploys: number;
    successes: number;
    failures: number;
    lastAt: string;
  }[];
  byTarget: Record<Target, { deploys: number; successes: number; failures: number }>;
  ranges: Record<AdminRangeKey, AdminBreakdown>;
  recent: AnalyticsEvent[];
  activeDeployments: number;
  uniqueDeployers: number;
};

export type EnvironmentSnapshot = {
  target: Target;
  label: string;
  appDir: string;
  dbName: string;
  url: string;
  lastDeploy?: Deployment;
  lastSuccess?: Deployment;
  health?: HealthSample;
  running?: Deployment;
};

export type Metrics = {
  total: number;
  successes: number;
  failures: number;
  successRate: number;
  avgDurationMs: number;
  p95DurationMs: number;
  deploysLast7Days: number;
  deploysLast24Hours: number;
  meanTimeToRecoverMs: number | null;
  currentStreak: number;
  byTarget: Record<
    Target,
    { total: number; successes: number; failures: number; avgDurationMs: number }
  >;
  daily: { date: string; success: number; failed: number; total: number }[];
  durationTrend: { id: string; startedAt: string; durationMs: number; status: DeployStatus }[];
  stageAverages: { id: StageId; label: string; avgDurationMs: number }[];
  healthLatency: { checkedAt: string; workshop?: number; coursework?: number }[];
};

export type Overview = {
  settings: Settings;
  metrics: Metrics;
  environments: EnvironmentSnapshot[];
  recentDeployments: Deployment[];
  activeDeployments: Deployment[];
  configured: boolean;
};

export type ConnectionTestResult = {
  ok: boolean;
  whoami?: string;
  home?: string;
  workshopExists?: boolean;
  courseworkExists?: boolean;
  workshopGit?: boolean;
  courseworkGit?: boolean;
  error?: string;
  latencyMs: number;
};

export const TARGETS: Target[] = ["workshop", "coursework"];

export const STAGE_DEFS: { id: StageId; label: string }[] = [
  { id: "connect", label: "SSH handshake" },
  { id: "inspect", label: "Inspect berth" },
  { id: "sync", label: "Sync repository" },
  { id: "composer", label: "Composer install" },
  { id: "env", label: "Environment" },
  { id: "key", label: "Application key" },
  { id: "migrate", label: "Migrations" },
  { id: "seed", label: "Seed database" },
  { id: "release", label: "Clear caches" },
  { id: "health", label: "Health probe" },
];
