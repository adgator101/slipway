import { createHash } from "node:crypto";
import { Client, type ConnectConfig } from "ssh2";
import type { Settings } from "./types";

/**
 * SSH_HOST_FINGERPRINTS lists the college server's host keys in `ssh-keygen -l`
 * format, separated by commas. They are checked whatever host is configured.
 */
function trustedFingerprints(): string[] {
  return (process.env.SSH_HOST_FINGERPRINTS ?? "").split(/[\s,]+/).filter((item) => item.startsWith("SHA256:"));
}

const UNTRUSTED_HOST_MESSAGE =
  "This server's identity does not match the college server, so Slipway stopped before sending your password. Check the server address in Settings, then tell the Slipway maintainer.";

export function isTrustedHostKey(key: Buffer): boolean {
  const digest = createHash("sha256").update(key).digest("base64").replace(/=+$/, "");
  return trustedFingerprints().includes(`SHA256:${digest}`);
}

export type SshSession = {
  client: Client;
  close: () => void;
};

export function connectSsh(settings: Settings, password: string): Promise<SshSession> {
  if (trustedFingerprints().length === 0) {
    return Promise.reject(new Error("SSH_HOST_FINGERPRINTS is not configured, so Slipway cannot verify the server."));
  }
  return new Promise((resolve, reject) => {
    const client = new Client();
    let untrusted = false;
    const config: ConnectConfig = {
      host: settings.serverHost,
      port: Number(settings.serverPort),
      username: settings.username,
      password,
      tryKeyboard: true,
      readyTimeout: 20_000,
      hostVerifier: (key: Buffer) => {
        untrusted = !isTrustedHostKey(key);
        return !untrusted;
      },
    };

    const onError = (error: Error) => {
      client.end();
      reject(untrusted ? new Error(UNTRUSTED_HOST_MESSAGE) : error);
    };

    client.on("keyboard-interactive", (_name, _instructions, _lang, prompts, finish) => {
      finish(prompts.map(() => password));
    });
    client.on("ready", () => {
      resolve({
        client,
        close: () => client.end(),
      });
    });
    client.on("error", onError);
    client.connect(config);
  });
}

export function execCommand(
  client: Client,
  command: string,
  onChunk?: (stream: "stdout" | "stderr", chunk: string) => void,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    client.exec(command, (error, stream) => {
      if (error) {
        reject(error);
        return;
      }
      let stdout = "";
      let stderr = "";
      stream.on("data", (data: Buffer) => {
        const chunk = data.toString("utf8");
        stdout += chunk;
        onChunk?.("stdout", chunk);
      });
      stream.stderr.on("data", (data: Buffer) => {
        const chunk = data.toString("utf8");
        stderr += chunk;
        onChunk?.("stderr", chunk);
      });
      stream.on("close", (code: number | null) => {
        resolve({ code: code ?? 1, stdout, stderr });
      });
    });
  });
}

export function execScript(
  client: Client,
  script: string,
  onChunk?: (stream: "stdout" | "stderr", chunk: string) => void,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    client.exec("bash -s", (error, stream) => {
      if (error) {
        reject(error);
        return;
      }
      let stdout = "";
      let stderr = "";
      stream.on("data", (data: Buffer) => {
        const chunk = data.toString("utf8");
        stdout += chunk;
        onChunk?.("stdout", chunk);
      });
      stream.stderr.on("data", (data: Buffer) => {
        const chunk = data.toString("utf8");
        stderr += chunk;
        onChunk?.("stderr", chunk);
      });
      stream.on("close", (code: number | null) => {
        resolve({ code: code ?? 1, stdout, stderr });
      });
      stream.end(script);
    });
  });
}
