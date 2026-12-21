import { StatusLamp } from "@/components/marks";
import { formatDuration } from "@/lib/format";
import type { Stage } from "@/lib/types";

export function Pipeline({ stages }: { stages: Stage[] }) {
  return (
    <ol className="space-y-2">
      {stages.map((stage, index) => {
        const tone =
          stage.status === "success"
            ? "live"
            : stage.status === "failed"
              ? "fail"
              : stage.status === "running"
                ? "run"
                : "idle";
        return (
          <li key={stage.id} className="flex items-center justify-between rounded-lg border border-line bg-surface px-3 py-2.5">
            <div className="flex items-center gap-3">
              <span className="w-6 text-sm text-mute">{index + 1}</span>
              <StatusLamp tone={tone} pulse={stage.status === "running"} />
              <span className="text-sm font-medium">{stage.label}</span>
            </div>
            <span className="text-sm capitalize text-mute">
              {stage.status}
              {stage.durationMs ? ` · ${formatDuration(stage.durationMs)}` : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
