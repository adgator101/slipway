"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

export function VisitBeacon() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) {
      return;
    }
    const key = `slipway-visit:${pathname}`;
    const last = Number(sessionStorage.getItem(key) ?? "0");
    if (Date.now() - last < 30_000) {
      return;
    }
    sessionStorage.setItem(key, String(Date.now()));
    void fetch("/api/collect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    });
  }, [pathname]);

  return null;
}
