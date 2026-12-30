import { Check, LoaderCircle, Minus, X } from "lucide-react";
import { formatDuration } from "@/lib/format";
import type { Stage, StageStatus } from "@/lib/types";

const STYLES: Record<StageStatus, { row: string; badge: string; status: string }> = {
  pending: {
    row: "border-line bg-surface",
    badge: "border-mute/60 bg-raised text-text",
    status: "text-mute",
  },
  running: {
    row: "border-info bg-info/10",
    badge: "border-info bg-info text-surface",
    status: "font-semibold text-info",
  },
  success: {
    row: "border-live/40 bg-live/5",
    badge: "border-live bg-live text-surface",
    status: "font-semibold text-live",
  },
  failed: {
    row: "border-fail bg-fail/10",
    badge: "border-fail bg-fail text-surface",
    status: "font-semibold text-fail",
  },
  skipped: {
    row: "border-dashed border-line bg-transparent",
    badge: "border-dashed border-mute/60 text-mute",
    status: "text-mute",
  },
};

function StageMark({ status, step }: { status: StageStatus; step: number }) {
  if (status === "success") return <Check size={14} />;
  if (status === "failed") return <X size={14} />;
  if (status === "running") return <LoaderCircle size={14} className="animate-spin" />;
  if (status === "skipped") return <Minus size={14} />;
  return step;
}

export function Pipeline({ stages }: { stages: Stage[] }) {
  return (
    <ol className="space-y-2">
      {stages.map((stage, index) => {
        const style = STYLES[stage.status];
        return (
          <li
            key={stage.id}
            className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 ${style.row}`}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span
                aria-hidden="true"
                className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs font-semibold ${style.badge}`}
              >
                <StageMark status={stage.status} step={index + 1} />
              </span>
              <span className={`text-sm font-medium ${stage.status === "skipped" ? "text-mute" : ""}`}>
                {stage.label}
              </span>
            </div>
            <span className={`shrink-0 text-sm capitalize ${style.status}`}>
              {stage.status}
              {stage.durationMs ? ` · ${formatDuration(stage.durationMs)}` : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
