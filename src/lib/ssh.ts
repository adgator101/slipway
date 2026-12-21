import { Client, type ConnectConfig } from "ssh2";
import type { Settings } from "./types";

export type SshSession = {
  client: Client;
  close: () => void;
};

export function connectSsh(settings: Settings, password: string): Promise<SshSession> {
  return new Promise((resolve, reject) => {
    const client = new Client();
    const config: ConnectConfig = {
      host: settings.serverHost,
      port: Number(settings.serverPort),
      username: settings.username,
      password,
      tryKeyboard: true,
      readyTimeout: 20_000,
    };

    const onError = (error: Error) => {
      client.end();
      reject(error);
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
