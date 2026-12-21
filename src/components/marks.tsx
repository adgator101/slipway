export function SlipwayMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
      <rect width="32" height="32" fill="#c4511a" />
      <path d="M7 22 L16 8 L25 22" fill="none" stroke="#fffaf4" strokeWidth="2" />
      <path d="M10 22 H22" stroke="#fffaf4" strokeWidth="2" />
    </svg>
  );
}

export function StatusLamp({
  tone,
  pulse = false,
}: {
  tone: "live" | "fail" | "warn" | "idle" | "run";
  pulse?: boolean;
}) {
  const color =
    tone === "live"
      ? "bg-live"
      : tone === "fail"
        ? "bg-fail"
        : tone === "warn"
          ? "bg-warn"
          : tone === "run"
            ? "bg-brand"
            : "bg-mute";
  return <span className={`lamp ${color} ${pulse ? "pulse" : ""}`} />;
}
