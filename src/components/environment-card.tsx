import {
  Activity,
  Clock,
  CircleCheck,
  Database,
  ExternalLink,
  Folder,
  Globe,
  GraduationCap,
  Hammer,
  History,
  Rocket,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { StatusLamp } from "@/components/marks";
import { StatusPill } from "@/components/status-pill";
import { formatDuration, formatRelative } from "@/lib/format";
import type { EnvironmentSnapshot } from "@/lib/types";

export function EnvironmentCard({
  env,
  hasAccount,
  detailed = false,
}: {
  env: EnvironmentSnapshot;
  hasAccount: boolean;
  detailed?: boolean;
}) {
  const { target, health, lastDeploy, lastSuccess, running } = env;
  const workshop = target === "workshop";
  const Heading = detailed ? "h2" : "h3";
  const Icon = workshop ? Hammer : GraduationCap;
  const tone = running ? "run" : health ? (health.ok ? "live" : "fail") : "idle";
  const siteStatus = running ? "Deploying" : health ? (health.ok ? "Online" : "Offline") : "Unchecked";

  return (
    <article id={target} className="panel flex flex-col">
      <div className="flex items-center gap-3 px-5 pt-5">
        <span
          className={`grid size-10 place-items-center rounded-xl ${workshop ? "bg-live/10 text-live" : "bg-info/10 text-info"}`}
        >
          <Icon size={21} />
        </span>
        <Heading className="font-display text-xl">{env.label}</Heading>
        <span
          className={`ml-auto flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
            running
              ? "bg-brand/10 text-brand"
              : health
                ? health.ok
                  ? "bg-live/10 text-live"
                  : "bg-fail/10 text-fail"
                : "bg-raised text-mute"
          }`}
        >
          <StatusLamp tone={tone} pulse={Boolean(running)} />
          {siteStatus}
        </span>
      </div>
      {hasAccount && (
        <a
          className="mx-5 mt-3 wrap-anywhere text-sm text-mute hover:underline"
          href={`${env.url}/`}
          target="_blank"
          rel="noreferrer"
        >
          {env.url}
        </a>
      )}
      <dl className="flex-1 space-y-2.5 p-5 text-[0.925rem]">
        <Row label="Folder" icon={<Folder size={16} />}>
          <code>~/{env.appDir}</code>
        </Row>
        <Row label="Database" icon={<Database size={16} />}>
          {hasAccount ? <code>{env.dbName}</code> : "Not configured"}
        </Row>
        <Row label="Last deploy" icon={<History size={16} />}>
          {lastDeploy ? (
            <Link
              className="inline-flex flex-wrap items-center justify-end gap-2 hover:underline"
              href={`/deployments/${lastDeploy.id}`}
            >
              <StatusPill status={lastDeploy.status} />
              {formatRelative(lastDeploy.startedAt)}
            </Link>
          ) : (
            "Never"
          )}
        </Row>
        {(detailed || health) && (
          <Row label="Response time" icon={<Activity size={16} />}>
            {health?.latencyMs != null ? `${health.latencyMs} ms` : "—"}
          </Row>
        )}
        {detailed && (
          <>
            <Row label="HTTP status" icon={<Globe size={16} />}>
              {health?.statusCode ?? "—"}
            </Row>
            <Row label="Last check" icon={<Clock size={16} />}>
              {formatRelative(health?.checkedAt)}
            </Row>
            <Row label="Last success" icon={<CircleCheck size={16} />}>
              {lastSuccess ? `${lastSuccess.branch} · ${formatRelative(lastSuccess.startedAt)}` : "None"}
            </Row>
            <Row label="Last successful duration" icon={<Timer size={16} />}>
              {formatDuration(lastSuccess?.durationMs)}
            </Row>
          </>
        )}
      </dl>
      {detailed && health?.error && <p className="px-5 pb-4 text-sm wrap-anywhere text-fail">{health.error}</p>}
      <div className="flex items-center gap-3 border-t border-line px-5 py-3.5">
        <Link
          href={`/launch?target=${target}`}
          aria-label={`Deploy ${env.label}`}
          className="btn btn-secondary flex-1"
        >
          <Rocket size={16} /> Deploy
        </Link>
        {hasAccount ? (
          <a href={`${env.url}/`} target="_blank" rel="noreferrer" className="btn btn-secondary flex-1">
            Open site <ExternalLink size={15} />
          </a>
        ) : (
          <button
            type="button"
            className="btn btn-secondary flex-1"
            disabled
            title="Set up your account to open the site"
          >
            Open site <ExternalLink size={15} />
          </button>
        )}
      </div>
    </article>
  );
}

function Row({ label, icon, children }: { label: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <dt className="flex shrink-0 items-center gap-2 text-mute">
        {icon}
        {label}
      </dt>
      <dd className="text-right wrap-anywhere [&_code]:text-[0.825rem]">{children}</dd>
    </div>
  );
}
