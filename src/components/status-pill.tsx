import type { DeployStatus } from "@/lib/types";

export function StatusPill({ status }: { status: DeployStatus | string }) {
  const tone =
    status === "success"
      ? "bg-live/10 text-live"
      : status === "failed"
        ? "bg-fail/10 text-fail"
        : status === "running" || status === "queued"
          ? "bg-brand/10 text-brand"
          : "bg-raised text-mute";
  return (
    <span className={`inline-flex px-2 py-0.5 text-xs font-semibold capitalize ${tone}`}>
      {status}
    </span>
  );
}
