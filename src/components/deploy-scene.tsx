import { STEPS, type LinkId, type NodeId, type WalkthroughStep } from "@/lib/deploy-walkthrough";

type Layout = {
  width: number;
  height: number;
  node: { w: number; h: number };
  server: { x: number; y: number; w: number; h: number };
  serverLabel: { x: number; y: number };
  sshLabel: { x: number; y: number };
  nodes: Record<NodeId, [number, number]>;
  links: Record<LinkId, string>;
};

const WIDE: Layout = {
  width: 760,
  height: 380,
  node: { w: 144, h: 62 },
  server: { x: 520, y: 14, w: 226, h: 352 },
  serverLabel: { x: 540, y: 42 },
  sshLabel: { x: 446, y: 174 },
  nodes: {
    browser: [86, 190],
    slipway: [330, 190],
    source: [330, 60],
    app: [633, 98],
    database: [633, 202],
    site: [633, 306],
  },
  links: {
    request: "M158 190 H258",
    ssh: "M402 190 H520",
    code: "M402 60 C470 60 490 98 561 98",
    query: "M633 129 V171",
    probe: "M330 221 C330 290 440 296 561 296",
    visit: "M86 221 C86 352 330 322 561 320",
  },
};

const TALL: Layout = {
  width: 360,
  height: 600,
  node: { w: 144, h: 58 },
  server: { x: 8, y: 256, w: 344, h: 336 },
  serverLabel: { x: 196, y: 284 },
  sshLabel: { x: 50, y: 226 },
  nodes: {
    browser: [90, 37],
    slipway: [90, 157],
    source: [270, 157],
    app: [270, 332],
    database: [270, 434],
    site: [270, 536],
  },
  links: {
    request: "M90 66 V128",
    ssh: "M90 186 V256",
    code: "M338 186 V303",
    query: "M270 361 V405",
    probe: "M140 186 C140 420 130 526 198 526",
    visit: "M18 40 C4 40 6 90 6 160 C6 420 30 548 198 548",
  },
};

const NODE_TEXT: Record<NodeId, [string, string]> = {
  browser: ["Your browser", "On your computer"],
  slipway: ["Slipway", "Runs in the cloud"],
  source: ["GitHub", "Your repository"],
  app: ["App folder", "~/apps/workshop"],
  database: ["Database", "MySQL"],
  site: ["Public site", "What visitors see"],
};

function Diagram({ step, index, layout, className }: {
  step: WalkthroughStep;
  index: number;
  layout: Layout;
  className: string;
}) {
  const { w, h } = layout.node;
  const activePath = step.link ? layout.links[step.link] : null;
  const serverActive = step.link === "ssh" || step.nodes.some((id) => ["app", "database", "site"].includes(id));

  return (
    <svg
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className={`scene w-full ${className}`}
      role="img"
      aria-label={`Diagram for step ${index + 1} of ${STEPS.length}: ${step.title}`}
    >
      <rect
        {...{ x: layout.server.x, y: layout.server.y, width: layout.server.w, height: layout.server.h }}
        rx="16"
        className={serverActive ? "scene-server is-active" : "scene-server"}
      />
      <text x={layout.serverLabel.x} y={layout.serverLabel.y} className="scene-title">
        College server
      </text>
      <text x={layout.sshLabel.x} y={layout.sshLabel.y} className="scene-detail">
        SSH
      </text>

      {Object.entries(layout.links).map(([id, d]) => (
        <path key={id} d={d} className="scene-link" />
      ))}
      {step.secure ? <path d={layout.links.ssh} className="scene-tunnel" /> : null}
      {activePath ? <path d={activePath} className="scene-link is-active" /> : null}

      {(Object.keys(layout.nodes) as NodeId[]).map((id) => {
        const [x, y] = layout.nodes[id];
        const [title, detail] =
          id === "source" && step.sourceLabel ? [step.sourceLabel, "From composer.lock"] : NODE_TEXT[id];
        return (
          <g key={id} className={step.nodes.includes(id) ? "scene-node is-active" : "scene-node"}>
            <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="12" />
            <text x={x} y={y - 3} textAnchor="middle" className="scene-title">
              {title}
            </text>
            <text x={x} y={y + 16} textAnchor="middle" className="scene-detail">
              {detail}
            </text>
          </g>
        );
      })}

      {activePath && step.packet ? (
        <circle
          key={index}
          r="8"
          className={`scene-packet ${step.direction === "both" ? "is-both" : ""}`}
          style={{ offsetPath: `path("${activePath}")` }}
        />
      ) : null}
    </svg>
  );
}

export function DeployScene({ step, index }: { step: WalkthroughStep; index: number }) {
  return (
    <>
      <Diagram step={step} index={index} layout={WIDE} className="hidden sm:block" />
      <Diagram step={step} index={index} layout={TALL} className="mx-auto max-w-sm sm:hidden" />
    </>
  );
}
