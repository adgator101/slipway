"use client";

import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { Moon, Sun } from "lucide-react";
import { useState } from "react";
import { SlipwayMark } from "@/components/marks";
import { useTheme } from "@/components/theme";

export function AdminLogin({ registered }: { registered: boolean }) {
  const { theme, toggle } = useTheme();
  const [bootstrap, setBootstrap] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const hasPasskey = registered;

  async function register() {
    setBusy(true);
    setError(null);
    try {
      const optionsResponse = await fetch("/api/admin/webauthn/register/options", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bootstrap }),
      });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) {
        throw new Error(options.error || "Could not start passkey registration.");
      }
      const attestation = await startRegistration({ optionsJSON: options });
      const verifyResponse = await fetch("/api/admin/webauthn/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(attestation),
      });
      const verify = await verifyResponse.json();
      if (!verifyResponse.ok) {
        throw new Error(verify.error || "Passkey registration failed.");
      }
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey registration failed.");
    } finally {
      setBusy(false);
    }
  }

  async function login() {
    setBusy(true);
    setError(null);
    try {
      const optionsResponse = await fetch("/api/admin/webauthn/login/options", { method: "POST" });
      const options = await optionsResponse.json();
      if (!optionsResponse.ok) {
        throw new Error(options.error || "Could not start passkey login.");
      }
      const assertion = await startAuthentication({ optionsJSON: options });
      const verifyResponse = await fetch("/api/admin/webauthn/login/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(assertion),
      });
      const verify = await verifyResponse.json();
      if (!verifyResponse.ok) {
        throw new Error(verify.error || "Passkey login failed.");
      }
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Passkey login failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4">
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          className="btn btn-secondary"
          aria-label={theme === "dark" ? "Use light mode" : "Use dark mode"}
          onClick={toggle}
        >
          {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          {theme === "dark" ? "Light" : "Dark"}
        </button>
      </div>
      <div className="panel p-6">
        <div className="flex items-center gap-3">
          <SlipwayMark className="h-10 w-10" />
          <div>
            <h1 className="font-display text-3xl">Slipway admin</h1>
            <p className="text-sm text-mute">Passkey required. This page is not linked from the student console.</p>
          </div>
        </div>

        {hasPasskey ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-mute">Unlock with the passkey registered on your device.</p>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void login()}>
              {busy ? "Waiting for passkey…" : "Unlock with passkey"}
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-mute">
              Register the first passkey with the bootstrap secret. After that, only that passkey can open this dashboard.
            </p>
            <label className="block text-sm">
              Bootstrap secret
              <input
                className="field"
                type="password"
                value={bootstrap}
                onChange={(event) => setBootstrap(event.target.value)}
                autoComplete="off"
              />
            </label>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || bootstrap.length < 24}
              onClick={() => void register()}
            >
              {busy ? "Waiting for passkey…" : "Register passkey"}
            </button>
          </div>
        )}
        {error ? <p className="mt-4 text-sm text-fail">{error}</p> : null}
      </div>
    </div>
  );
}
