"use client";

import { useEffect, useState } from "react";
import { useConsole } from "@/components/console-context";
import { api } from "@/lib/client";
import type { ConnectionTestResult, Settings } from "@/lib/types";

type SettingsResponse = {
  settings: Settings;
  defaults: Settings;
  legacy: Partial<Settings> | null;
};

export function SettingsPage() {
  const { refresh } = useConsole();
  const [form, setForm] = useState<Settings | null>(null);
  const [legacy, setLegacy] = useState<Partial<Settings> | null>(null);
  const [sshPassword, setSshPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<ConnectionTestResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<SettingsResponse>("/api/settings").then((data) => {
      setForm(data.settings);
      setLegacy(data.legacy);
    });
  }, []);

  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function save() {
    if (!form) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ ...form, onboarded: true }) });
      setMessage("Settings saved. Passwords are never stored.");
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function testConnection() {
    setBusy(true);
    setError(null);
    try {
      if (form) {
        await api("/api/settings", { method: "PUT", body: JSON.stringify({ ...form, onboarded: true }) });
      }
      const result = await api<ConnectionTestResult>("/api/connection/test", {
        method: "POST",
        body: JSON.stringify({ sshPassword }),
      });
      setTest(result);
      setMessage("Server connection succeeded.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Connection failed.");
    } finally {
      setBusy(false);
    }
  }

  if (!form) {
    return <p className="text-sm text-mute">Loading settings…</p>;
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Settings</h1>
        <p className="mt-2 max-w-2xl text-mute">
          These are the same values deploy.sh asks for. Slipway stores the host, username, repository, and domain.
          Passwords are entered for each deploy.
        </p>
      </section>

      <div className="panel p-4 text-sm text-mute">
        If Slipway is hosted in the cloud, your laptop does not SSH. The hosted app still connects to the college
        server, and that server pulls the chosen branch from GitHub. Use a host that can run Node.js for more than a
        minute and keep a persistent disk, such as a VPS, Railway, or Render.
      </div>

      {legacy?.username ? (
        <div className="panel flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between">
          <p className="text-sm text-mute">
            Found saved deploy.sh settings for <span className="font-mono text-text">{legacy.username}</span>.
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() =>
              setForm((current) =>
                current
                  ? {
                      ...current,
                      serverHost: legacy.serverHost || current.serverHost,
                      serverPort: legacy.serverPort || current.serverPort,
                      username: legacy.username || current.username,
                      repoUrl: legacy.repoUrl || current.repoUrl,
                      baseDomain: legacy.baseDomain || current.baseDomain,
                    }
                  : current,
              )
            }
          >
            Import deploy.sh settings
          </button>
        </div>
      ) : null}

      <section className="panel grid gap-4 p-5 md:grid-cols-2">
        <Field label="SSH host" value={form.serverHost} onChange={(value) => update("serverHost", value)} />
        <Field label="SSH port" value={form.serverPort} onChange={(value) => update("serverPort", value)} />
        <Field label="Server username" value={form.username} onChange={(value) => update("username", value)} />
        <Field label="GitHub repository URL" value={form.repoUrl} onChange={(value) => update("repoUrl", value)} />
        <div className="md:col-span-2">
          <Field label="Public base domain" value={form.baseDomain} onChange={(value) => update("baseDomain", value)} />
        </div>
        <label className="text-sm font-medium md:col-span-2">
          Server password for connection test
          <input
            type="password"
            value={sshPassword}
            onChange={(event) => setSshPassword(event.target.value)}
            className="field"
            autoComplete="off"
          />
        </label>
      </section>

      {error ? <p className="text-sm text-fail">{error}</p> : null}
      {message ? <p className="text-sm text-live">{message}</p> : null}

      {test ? (
        <section className="panel p-5 text-sm">
          <h2 className="font-display text-2xl">Last connection test</h2>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            <div>User: {test.whoami}</div>
            <div>Response time: {test.latencyMs}ms</div>
            <div>Workshop folder: {test.workshopExists ? "present" : "missing"}</div>
            <div>Coursework folder: {test.courseworkExists ? "present" : "missing"}</div>
            <div>Workshop git repo: {test.workshopGit ? "yes" : "no"}</div>
            <div>Coursework git repo: {test.courseworkGit ? "yes" : "no"}</div>
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={busy} onClick={() => void save()} className="btn btn-primary">
          Save settings
        </button>
        <button type="button" disabled={busy} onClick={() => void testConnection()} className="btn btn-secondary">
          Test connection
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={async () => {
            await api("/api/demo", { method: "POST" });
            await refresh(false);
            setMessage("Sample activity loaded.");
          }}
        >
          Load sample activity
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={async () => {
            await api("/api/demo", { method: "DELETE" });
            await refresh(false);
            setMessage("Sample activity cleared.");
          }}
        >
          Clear sample activity
        </button>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input value={value} onChange={(event) => onChange(event.target.value)} className="field font-mono" />
    </label>
  );
}
