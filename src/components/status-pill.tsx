import { CircleCheck, CircleDashed, CircleX, LoaderCircle } from "lucide-react";
import type { DeployStatus } from "@/lib/types";

export function StatusPill({ status }: { status: DeployStatus | string }) {
  const active = status === "running" || status === "queued";
  const [Icon, tone] =
    status === "success"
      ? ([CircleCheck, "bg-live/10 text-live"] as const)
      : status === "failed"
        ? ([CircleX, "bg-fail/10 text-fail"] as const)
        : active
          ? ([LoaderCircle, "bg-brand/10 text-brand"] as const)
          : ([CircleDashed, "bg-raised text-mute"] as const);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}
    >
      <Icon size={13} className={active ? "animate-spin" : ""} />
      {status}
    </span>
  );
}
