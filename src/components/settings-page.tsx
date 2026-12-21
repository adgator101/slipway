"use client";

import { useEffect, useState } from "react";
import { useConsole } from "@/components/console-context";
import { api } from "@/lib/client";
import { clearLocalAccount, readLocalAccount, writeLocalAccount } from "@/lib/local-account";
import type { ConnectionTestResult, Settings } from "@/lib/types";

type SettingsResponse = {
  settings: Settings;
  defaults: Settings;
};

export function SettingsPage() {
  const { refresh } = useConsole();
  const [form, setForm] = useState<Settings | null>(null);
  const [sshPassword, setSshPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<ConnectionTestResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<SettingsResponse>("/api/settings")
      .then((data) => {
        const account = readLocalAccount();
        setForm({
          ...data.settings,
          username: account.username,
          repoUrl: account.repoUrl,
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : "Could not load settings.");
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
      writeLocalAccount({ username: form.username, repoUrl: form.repoUrl });
      setMessage("Saved. This browser will remember your username and repository.");
      await refresh(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function forgetAccount() {
    clearLocalAccount();
    setForm((current) => (current ? { ...current, username: "", repoUrl: "" } : current));
    setTest(null);
    setMessage("Forgot the username and repository saved in this browser.");
    await refresh(true);
  }

  async function testConnection() {
    setBusy(true);
    setError(null);
    try {
      if (form) {
        await api("/api/settings", { method: "PUT", body: JSON.stringify({ ...form, onboarded: true }) });
        writeLocalAccount({ username: form.username, repoUrl: form.repoUrl });
      }
      const result = await api<ConnectionTestResult>("/api/connection/test", {
        method: "POST",
        body: JSON.stringify({ sshPassword, username: form?.username }),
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
    return error ? <p className="text-fail">{error}</p> : <p className="text-sm text-mute">Loading settings…</p>;
  }

  return (
    <div className="space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Settings</h1>
        <p className="mt-2 max-w-2xl text-mute">
          These are the same values deploy.sh asks for. Host, port, and domain are shared for the class.
          Your username and GitHub repository stay in this browser, so reopening Slipway on this device
          does not ask for them again. Another phone or laptop starts empty. Passwords are entered for each deploy.
        </p>
      </section>

      <div className="panel p-4 text-sm text-mute">
        If Slipway is hosted in the cloud, your laptop does not SSH. The hosted app still connects to the college
        server, and that server pulls the chosen branch from GitHub. Settings and deploy history are stored in
        Supabase, not on the server disk.
      </div>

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
        <button type="button" disabled={busy} onClick={() => void forgetAccount()} className="btn btn-secondary">
          Forget this account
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
