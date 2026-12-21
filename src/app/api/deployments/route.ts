import { belongsToUsername } from "@/lib/account-scope";
import { startDeployment } from "@/lib/engine";
import { storeErrorResponse } from "@/lib/http";
import { listDeployments, publicDeployment } from "@/lib/store";
import { assertTarget } from "@/lib/validate";

export async function GET(request: Request) {
  try {
    const username = new URL(request.url).searchParams.get("username") ?? "";
    const deployments = (await listDeployments()).filter((item) => belongsToUsername(item, username));
    return Response.json({ deployments: deployments.map(publicDeployment) });
  } catch (error) {
    return storeErrorResponse(error, "Could not load deployments.");
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      target?: string;
      branch?: string;
      seed?: boolean;
      updateEnv?: boolean;
      simulate?: boolean;
      sshPassword?: string;
      dbPassword?: string;
      username?: string;
      repoUrl?: string;
    };
    const deployment = await startDeployment({
      target: assertTarget(String(body.target ?? "")),
      branch: String(body.branch ?? "main"),
      seed: Boolean(body.seed),
      updateEnv: Boolean(body.updateEnv),
      simulate: Boolean(body.simulate),
      sshPassword: body.sshPassword,
      dbPassword: body.dbPassword,
      username: body.username,
      repoUrl: body.repoUrl,
    });
    return Response.json({ deployment: publicDeployment(deployment) }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start deployment.";
    if (message.includes("Supabase")) {
      return storeErrorResponse(error, message);
    }
    return Response.json({ error: message }, { status: 400 });
  }
}
