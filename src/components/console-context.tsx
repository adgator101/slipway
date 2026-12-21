"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { Overview } from "@/lib/types";

type ConsoleContextValue = {
  overview: Overview | null;
  error: string | null;
  loading: boolean;
  refresh: (probe?: boolean) => Promise<void>;
};

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

export function ConsoleProvider({ children }: { children: React.ReactNode }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (probe = false) => {
    try {
      const data = await api<Overview>(`/api/overview${probe ? "?probe=1" : ""}`);
      setOverview(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;

    const load = (probe: boolean) => {
      api<Overview>(`/api/overview${probe ? "?probe=1" : ""}`)
        .then((data) => {
          if (!alive) {
            return;
          }
          setOverview(data);
          setError(null);
        })
        .catch((err: unknown) => {
          if (!alive) {
            return;
          }
          setError(err instanceof Error ? err.message : "Could not load console.");
        })
        .finally(() => {
          if (alive) {
            setLoading(false);
          }
        });
    };

    load(true);
    const timer = window.setInterval(() => load(false), 8000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const value = useMemo(
    () => ({ overview, error, loading, refresh }),
    [overview, error, loading, refresh],
  );

  return <ConsoleContext.Provider value={value}>{children}</ConsoleContext.Provider>;
}

export function useConsole() {
  const value = useContext(ConsoleContext);
  if (!value) {
    throw new Error("useConsole must be used inside ConsoleProvider");
  }
  return value;
}
