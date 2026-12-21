"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState } from "react";
import { ConsoleProvider, useConsole } from "@/components/console-context";
import { SlipwayMark, StatusLamp } from "@/components/marks";
import { ThemeProvider, useTheme } from "@/components/theme";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/launch", label: "Deploy" },
  { href: "/deployments", label: "Deployments" },
  { href: "/environments", label: "Environments" },
  { href: "/metrics", label: "Metrics" },
  { href: "/settings", label: "Settings" },
];

function ShellInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { overview } = useConsole();
  const { theme, toggle } = useTheme();
  const [open, setOpen] = useState(false);

  const workshop = overview?.environments.find((item) => item.target === "workshop");
  const coursework = overview?.environments.find((item) => item.target === "coursework");

  return (
    <div className="flex min-h-screen">
      <aside
        className={`fixed inset-y-0 left-0 z-30 flex h-screen w-[240px] shrink-0 flex-col self-start overflow-y-auto border-r border-sidebar-line bg-sidebar text-sidebar-text transition-transform lg:sticky lg:top-0 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <Link href="/" className="flex items-center gap-3 px-5 py-5" onClick={() => setOpen(false)}>
          <SlipwayMark className="h-9 w-9" />
          <div>
            <div className="font-display text-xl leading-none">Slipway</div>
            <div className="mt-1 text-xs text-sidebar-mute">Course deploy</div>
          </div>
        </Link>

        <nav className="flex-1 space-y-1 px-3">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`block border-l-2 px-3 py-2.5 text-sm ${
                  active
                    ? "border-brand bg-sidebar-active text-sidebar-text"
                    : "border-transparent text-sidebar-mute hover:bg-sidebar-active hover:text-sidebar-text"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-sidebar-line px-5 py-4">
          <EnvRow label="Workshop" ok={workshop?.health?.ok} running={Boolean(workshop?.running)} />
          <EnvRow label="Coursework" ok={coursework?.health?.ok} running={Boolean(coursework?.running)} />
          <button
            type="button"
            onClick={toggle}
            className="mt-2 w-full border border-sidebar-line px-3 py-2 text-left text-sm text-sidebar-text hover:bg-sidebar-active"
          >
            {theme === "dark" ? "Light mode" : "Dark mode"}
          </button>
          <p className="text-xs text-sidebar-mute">
            {overview?.settings.username ? overview.settings.username : "No account configured"}
          </p>
        </div>
      </aside>

      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3 lg:hidden">
          <button type="button" className="btn btn-secondary" onClick={() => setOpen(true)}>
            Menu
          </button>
          <Link href="/" className="flex items-center gap-2">
            <SlipwayMark className="h-8 w-8" />
            <span className="font-display text-lg leading-none">Slipway</span>
          </Link>
          <button type="button" className="btn btn-secondary" onClick={toggle}>
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </header>
        <main className="flex-1 px-4 py-6 md:px-8">{children}</main>
      </div>
    </div>
  );
}

function EnvRow({ label, ok, running }: { label: string; ok?: boolean; running: boolean }) {
  const text = running ? "Deploying" : ok ? "Online" : ok === false ? "Offline" : "Unknown";
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="flex items-center gap-2 text-sidebar-mute">
        <StatusLamp tone={running ? "run" : ok ? "live" : ok === false ? "fail" : "idle"} pulse={running} />
        {label}
      </span>
      <span className="text-sidebar-text">{text}</span>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ConsoleProvider>
        <Suspense fallback={<div className="min-h-screen bg-bg" />}>
          <ShellInner>{children}</ShellInner>
        </Suspense>
      </ConsoleProvider>
    </ThemeProvider>
  );
}
