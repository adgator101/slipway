"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { appUrl, dbName, isConfigured } from "@/lib/defaults";
import { readLocalAccount } from "@/lib/local-account";
import type { Overview } from "@/lib/types";

type ConsoleContextValue = {
  overview: Overview | null;
  error: string | null;
  loading: boolean;
  refresh: (probe?: boolean) => Promise<void>;
};

const ConsoleContext = createContext<ConsoleContextValue | null>(null);

function overviewPath(probe: boolean): string {
  const params = new URLSearchParams();
  if (probe) {
    params.set("probe", "1");
  }
  const account = readLocalAccount();
  if (account.username) {
    params.set("username", account.username);
  }
  const query = params.toString();
  return query ? `/api/overview?${query}` : "/api/overview";
}

function withLocalAccount(data: Overview): Overview {
  const account = readLocalAccount();
  const settings = {
    ...data.settings,
    username: account.username,
    repoUrl: account.repoUrl,
  };
  return {
    ...data,
    settings,
    configured: isConfigured(settings),
    environments: data.environments.map((env) => ({
      ...env,
      dbName: settings.username ? dbName(settings.username, env.target) : `username_${env.target}`,
      url: settings.username ? appUrl(settings, env.target) : `${settings.baseDomain}/~username/${env.target}`,
    })),
  };
}

export function ConsoleProvider({ children }: { children: React.ReactNode }) {
  const [overview, setOverview] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (probe = false) => {
    try {
      const data = await api<Overview>(overviewPath(probe));
      setOverview(withLocalAccount(data));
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
      api<Overview>(overviewPath(probe))
        .then((data) => {
          if (!alive) {
            return;
          }
          setOverview(withLocalAccount(data));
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
