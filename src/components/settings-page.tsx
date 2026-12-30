"use client";

import { ArrowRight, ChevronDown, CircleCheck, CircleUserRound, KeyRound, Server } from "lucide-react";
import Link from "next/link";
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
  const { overview, refresh } = useConsole();
  const [form, setForm] = useState<Settings | null>(null);
  const [sshPassword, setSshPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<ConnectionTestResult | null>(null);
  const [pending, setPending] = useState<"save" | "test" | "forget" | null>(null);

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
    setError(null);
    setMessage(null);
    setTest(null);
    setForm((current) => (current ? { ...current, [key]: value } : current));
  }

  async function save(testSsh = false) {
    if (!form) return;
    setPending(testSsh ? "test" : "save");
    setError(null);
    setMessage(null);
    setTest(null);
    try {
      await api("/api/settings", { method: "PUT", body: JSON.stringify({ ...form, onboarded: true }) });
      writeLocalAccount({ username: form.username, repoUrl: form.repoUrl });
      setMessage("Settings saved.");
      void refresh(true);

      if (testSsh) {
        const result = await api<ConnectionTestResult>("/api/connection/test", {
          method: "POST",
          body: JSON.stringify({ sshPassword, username: form.username }),
        });
        setTest(result);
        setMessage("Settings saved. Server connection succeeded.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSshPassword("");
      setPending(null);
    }
  }

  async function forgetAccount() {
    setPending("forget");
    clearLocalAccount();
    setForm((current) => (current ? { ...current, username: "", repoUrl: "" } : current));
    setSshPassword("");
    setError(null);
    setTest(null);
    setMessage("Removed your username and repository from this browser.");
    await refresh(true);
    setPending(null);
  }

  if (!form) {
    return error ? (
      <p role="alert" className="text-fail">
        {error}
      </p>
    ) : (
      <p className="text-sm text-mute">Loading settings…</p>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <section>
        <h1 className="font-display text-3xl md:text-4xl">Settings</h1>
        <p className="mt-1 text-mute">Connect your server account and GitHub repository to Slipway.</p>
      </section>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <fieldset className="min-w-0 space-y-5" disabled={Boolean(pending)}>
          <section className="panel p-5 sm:p-6">
            <h2 className="font-display flex items-center gap-2.5">
              <CircleUserRound size={20} /> Your account
            </h2>
            <p className="mt-1 text-mute">Your username and repository are saved in this browser.</p>
            <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1.6fr]">
              <Field
                label="Server username"
                value={form.username}
                placeholder="Your college username"
                onChange={(value) => update("username", value)}
              />
              <Field
                label="GitHub repository URL"
                value={form.repoUrl}
                placeholder="https://github.com/user/repo"
                onChange={(value) => update("repoUrl", value)}
              />
            </div>
          </section>
          <details className="panel group p-5 sm:p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <span>
                <span className="font-display flex items-center gap-2.5 text-xl">
                  <Server size={20} /> College server
                </span>
                <span className="mt-1 block text-mute">Host, port, and domain are shared with your class.</span>
              </span>
              <ChevronDown size={19} className="text-mute transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-5 grid gap-4 md:grid-cols-[2fr_1fr]">
              <Field label="SSH host" value={form.serverHost} onChange={(value) => update("serverHost", value)} />
              <Field label="SSH port" value={form.serverPort} onChange={(value) => update("serverPort", value)} />
              <div className="md:col-span-2">
                <Field
                  label="Public base domain"
                  value={form.baseDomain}
                  onChange={(value) => update("baseDomain", value)}
                />
              </div>
            </div>
          </details>
          <details className="panel group p-5 sm:p-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
              <span>
                <span className="font-display flex items-center gap-2.5 text-xl">
                  <KeyRound size={20} /> Test connection
                </span>
                <span className="mt-1 block text-mute">
                  Optionally check SSH access before your first deployment.
                </span>
              </span>
              <ChevronDown size={19} className="text-mute transition-transform group-open:rotate-180" />
            </summary>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
              <label className="flex-1 text-sm font-medium">
                Server password
                <input
                  type="password"
                  value={sshPassword}
                  onChange={(event) => setSshPassword(event.target.value)}
                  className="field"
                  autoComplete="off"
                  placeholder="Used once and never stored"
                />
              </label>
              <button
                type="button"
                disabled={!sshPassword}
                onClick={(event) => {
                  if (event.currentTarget.form?.reportValidity()) void save(true);
                }}
                className="btn btn-secondary"
              >
                {pending === "test" ? "Testing…" : "Save and test"}
              </button>
            </div>
            {test && (
              <div className="mt-5 grid gap-2 border-t border-line pt-4 text-sm sm:grid-cols-2">
                <div>User: {test.whoami}</div>
                <div>Response time: {test.latencyMs} ms</div>
                <div>Workshop folder: {test.workshopExists ? "present" : "missing"}</div>
                <div>Coursework folder: {test.courseworkExists ? "present" : "missing"}</div>
                <div>Workshop Git repo: {test.workshopGit ? "yes" : "no"}</div>
                <div>Coursework Git repo: {test.courseworkGit ? "yes" : "no"}</div>
              </div>
            )}
          </details>
          {message && (
            <div
              role="status"
              className="flex flex-wrap items-center gap-2 rounded-lg bg-live/10 px-4 py-3 text-live"
            >
              <CircleCheck size={18} /> {message}
              {form.username && !pending && !error && (
                <Link className="ml-auto flex items-center gap-2 font-semibold hover:underline" href="/launch">
                  Continue to deploy <ArrowRight size={16} />
                </Link>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="wrap-anywhere text-fail">
              {error}
            </p>
          )}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <button type="submit" className="btn btn-primary">
              {pending === "save" ? "Saving…" : "Save settings"}
            </button>
            {overview?.settings.username && (
              <button
                type="button"
                onClick={() => void forgetAccount()}
                className="py-2 text-sm font-semibold text-fail hover:underline"
              >
                Forget this account
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      <input
        required
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="field font-mono"
      />
    </label>
  );
}
