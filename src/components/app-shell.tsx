"use client";

import {
  ChartNoAxesColumn,
  ChevronRight,
  CircleUserRound,
  History,
  LayoutDashboard,
  Menu,
  Moon,
  Rocket,
  Server,
  Settings,
  Sun,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { ConsoleProvider, useConsole } from "@/components/console-context";
import { SlipwayMark, StatusLamp } from "@/components/marks";
import { ThemeProvider, useTheme } from "@/components/theme";

const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/launch", label: "Deploy", icon: Rocket },
  { href: "/deployments", label: "Deployments", icon: History },
  { href: "/environments", label: "Environments", icon: Server },
  { href: "/metrics", label: "Metrics", icon: ChartNoAxesColumn },
  { href: "/settings", label: "Settings", icon: Settings },
];

function Brand({ close }: { close?: () => void }) {
  return (
    <Link href="/" onClick={close} className="flex items-center gap-2.5">
      <SlipwayMark className="size-9" />
      <span className="font-display text-[1.65rem] leading-none">Slipway</span>
    </Link>
  );
}

function Sidebar({ close }: { close?: () => void }) {
  const pathname = usePathname();
  const { overview } = useConsole();
  const { theme, toggle } = useTheme();
  const username = overview?.settings.username;
  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <div className="flex min-h-full flex-col px-4 py-6">
      <div className="mb-10 flex items-center justify-between px-2">
        <Brand close={close} />
        {close && (
          <button onClick={close} aria-label="Close navigation" type="button" className="p-2">
            <X size={20} />
          </button>
        )}
      </div>
      <nav aria-label="Main" className="space-y-1">
        <p className="sidebar-label">Workspace</p>
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={close}
              className="nav-link"
            >
              <Icon size={18} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6 border-t border-sidebar-line pt-6">
        <p className="sidebar-label">Site status</p>
        {overview?.environments.map(({ label, target, health, running }) => (
          <Link
            key={target}
            href={`/environments#${target}`}
            onClick={close}
            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-sidebar-active"
          >
            <StatusLamp
              tone={running ? "run" : health?.ok ? "live" : health ? "fail" : "idle"}
              pulse={Boolean(running)}
            />
            {label}
            <span className="ml-auto text-xs text-sidebar-mute">
              {running ? "Deploying" : health ? (health.ok ? "Online" : "Offline") : "Unchecked"}
            </span>
          </Link>
        ))}
      </div>

      <div className="mt-auto pt-10">
        <button
          type="button"
          role="switch"
          aria-label="Dark mode"
          aria-checked={theme === "dark"}
          onClick={toggle}
          className="nav-link w-full"
        >
          <ThemeIcon size={18} />
          Dark mode
          <span
            className="ml-auto flex h-5 w-9 items-center rounded-full bg-sidebar-active p-0.5"
            aria-hidden="true"
            style={{ backgroundColor: theme === "dark" ? "var(--action)" : undefined }}
          >
            <span
              className={`size-4 rounded-full bg-white transition-transform ${theme === "dark" ? "translate-x-4" : ""}`}
            />
          </span>
        </button>
        <Link
          href="/settings"
          onClick={close}
          className="mt-4 flex items-center gap-3 border-t border-sidebar-line px-2 pt-5 hover:text-white"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sidebar-active font-semibold uppercase">
            {username?.slice(0, 2) || <CircleUserRound size={20} />}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{username || "Guest"}</span>
            <span className="block text-sm text-sidebar-mute">
              {username ? "Account settings" : "Set up account"}
            </span>
          </span>
          <ChevronRight size={16} className="ml-auto text-sidebar-mute" />
        </Link>
      </div>
    </div>
  );
}

function ShellInner({ children }: { children: React.ReactNode }) {
  const menu = useRef<HTMLDialogElement>(null);
  const { theme, toggle } = useTheme();
  return (
    <div className="console flex min-h-screen">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 overflow-y-auto bg-sidebar text-sidebar-text lg:block">
        <Sidebar />
      </aside>
      <dialog
        ref={menu}
        aria-label="Navigation"
        className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-64 bg-sidebar text-sidebar-text backdrop:bg-black/40"
        onClick={(event) => {
          if (event.target === event.currentTarget) menu.current?.close();
        }}
      >
        <Sidebar close={() => menu.current?.close()} />
      </dialog>
      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between bg-sidebar px-3 py-3 text-sidebar-text lg:hidden">
          <button
            type="button"
            aria-label="Open navigation"
            className="p-2"
            onClick={() => menu.current?.showModal()}
          >
            <Menu size={22} />
          </button>
          <Brand />
          <button
            type="button"
            aria-label={theme === "dark" ? "Use light mode" : "Use dark mode"}
            className="p-2"
            onClick={toggle}
          >
            {theme === "dark" ? <Sun size={21} /> : <Moon size={21} />}
          </button>
        </header>
        <main className="mx-auto max-w-[1296px] px-4 py-6 sm:px-7 md:py-8 xl:px-10 2xl:px-12">{children}</main>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <ConsoleProvider>
        <ShellInner>{children}</ShellInner>
      </ConsoleProvider>
    </ThemeProvider>
  );
}
