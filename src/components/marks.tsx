export function SlipwayMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="12" fill="var(--brand)" />
      <path
        d="M9 49c6-4 10 4 16 0s10 4 16 0 10 4 14 0"
        fill="none"
        stroke="#fffaf4"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M11 17 L33 43" fill="none" stroke="#fffaf4" strokeWidth="4" strokeLinecap="round" />
      <path d="M21 13 L43 39" fill="none" stroke="#fffaf4" strokeWidth="4" strokeLinecap="round" />
      <path d="M24 20 L46 20 L51 29 L20 29 Z" fill="#fffaf4" />
      <path d="M29 20 V14 H41 V20" fill="#17211c" />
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
