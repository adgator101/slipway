import { GitBranch, PackageOpen } from "lucide-react";
import Link from "next/link";
import { StatusPill } from "@/components/status-pill";
import { formatDuration, formatRelative, formatStamp, shortId } from "@/lib/format";
import type { Deployment } from "@/lib/types";

export function DeploymentList({
  rows,
  recent = false,
  empty,
}: {
  rows: Deployment[];
  recent?: boolean;
  empty: string;
}) {
  if (!rows.length) {
    return (
      <div className="flex flex-col items-center px-5 py-8 text-center">
        <span className="mb-3 grid size-12 place-items-center rounded-full bg-raised text-mute">
          <PackageOpen size={24} />
        </span>
        <p className="text-lg font-semibold">No deployments yet</p>
        <p className="mt-1 text-[0.925rem] text-mute">{empty}</p>
      </div>
    );
  }

  return (
    <>
      <ul className="divide-y divide-line md:hidden">
        {rows.map((item) => (
          <li key={item.id}>
            <Link href={`/deployments/${item.id}`} className="block p-4 text-sm hover:bg-raised">
              <div className="flex items-center justify-between">
                <span className="font-semibold capitalize">
                  {item.target}
                  {item.simulate && " · Practice"}
                </span>
                <StatusPill status={item.status} />
              </div>
              <p className="my-2 flex items-center gap-2 font-mono text-xs wrap-anywhere">
                <GitBranch size={15} />
                {item.branch}
                {!recent && item.commit && ` · ${item.commit}`}
              </p>
              <p className="text-mute">
                {shortId(item.id)} · {formatDuration(item.durationMs)} ·{" "}
                {recent ? formatRelative(item.startedAt) : formatStamp(item.startedAt)}
              </p>
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="text-mute">
            <tr>
              {[
                "Deploy",
                "Environment",
                "Branch",
                ...(recent ? [] : ["Commit"]),
                "Status",
                "Duration",
                "Started",
              ].map((label) => (
                <th key={label} className="px-4 py-3 font-semibold">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((item) => (
              <tr key={item.id} className="border-t border-line hover:bg-raised/70">
                <td className="px-4 py-3">
                  <Link href={`/deployments/${item.id}`} className="text-link font-mono">
                    {shortId(item.id)}
                    {item.simulate && " · practice"}
                  </Link>
                </td>
                <td className="px-4 py-3 capitalize">{item.target}</td>
                <td className="px-4 py-3 font-mono">{item.branch}</td>
                {!recent && <td className="px-4 py-3 font-mono">{item.commit ?? "—"}</td>}
                <td className="px-4 py-3">
                  <StatusPill status={item.status} />
                </td>
                <td className="px-4 py-3">{formatDuration(item.durationMs)}</td>
                <td className="px-4 py-3 text-mute">
                  {recent ? formatRelative(item.startedAt) : formatStamp(item.startedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
