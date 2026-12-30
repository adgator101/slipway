"use client";

import { usePathname } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { VisitBeacon } from "@/components/visit-beacon";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) {
    return children;
  }
  return (
    <AppShell>
      <VisitBeacon />
      {children}
    </AppShell>
  );
}
