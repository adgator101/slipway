import { recordSsh } from "@/lib/analytics";
import { buildInspectScript } from "@/lib/remote-script";
import { connectSsh, execScript } from "@/lib/ssh";
import { getSettings } from "@/lib/store";
import type { ConnectionTestResult } from "@/lib/types";

function parseInspect(stdout: string): Partial<ConnectionTestResult> {
  const values: Record<string, string> = {};
  for (const line of stdout.split("\n")) {
    const match = line.match(/^([A-Z_]+)=(.*)$/);
    if (match) {
      values[match[1]] = match[2] ?? "";
    }
  }
  return {
    whoami: values.WHOAMI,
    home: values.HOME,
    workshopExists: values.DIR_workshop === "yes",
    courseworkExists: values.DIR_coursework === "yes",
    workshopGit: values.GIT_workshop === "yes",
    courseworkGit: values.GIT_coursework === "yes",
  };
}

export async function POST(request: Request) {
  const started = Date.now();
  try {
    const body = (await request.json()) as { sshPassword?: string; username?: string };
    if (!body.sshPassword) {
      return Response.json({ ok: false, error: "SSH password is required.", latencyMs: 0 }, { status: 400 });
    }
    const settings = {
      ...(await getSettings()),
      username: String(body.username ?? "").trim(),
    };
    if (!settings.username) {
      return Response.json({ ok: false, error: "Username is required.", latencyMs: 0 }, { status: 400 });
    }
    let session: Awaited<ReturnType<typeof connectSsh>>;
    try {
      session = await connectSsh(settings, body.sshPassword);
      await recordSsh({ username: settings.username, ok: true, source: "test" });
    } catch (error) {
      await recordSsh({ username: settings.username, ok: false, source: "test" });
      throw error;
    }
    try {
      const result = await execScript(session.client, buildInspectScript());
      if (result.code !== 0) {
        const payload: ConnectionTestResult = {
          ok: false,
          error: result.stderr || "Remote inspect failed.",
          latencyMs: Date.now() - started,
        };
        return Response.json(payload, { status: 502 });
      }
      const payload: ConnectionTestResult = {
        ok: true,
        latencyMs: Date.now() - started,
        ...parseInspect(result.stdout),
      };
      return Response.json(payload);
    } finally {
      session.close();
    }
  } catch (error) {
    const payload: ConnectionTestResult = {
      ok: false,
      error: error instanceof Error ? error.message : "SSH connection failed.",
      latencyMs: Date.now() - started,
    };
    return Response.json(payload, { status: 502 });
  }
}
