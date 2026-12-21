import { startDeployment } from "@/lib/engine";
import { listDeployments, publicDeployment } from "@/lib/store";
import { assertTarget } from "@/lib/validate";

export async function GET() {
  const deployments = await listDeployments();
  return Response.json({ deployments: deployments.map(publicDeployment) });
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
    };
    const deployment = await startDeployment({
      target: assertTarget(String(body.target ?? "")),
      branch: String(body.branch ?? "main"),
      seed: Boolean(body.seed),
      updateEnv: Boolean(body.updateEnv),
      simulate: Boolean(body.simulate),
      sshPassword: body.sshPassword,
      dbPassword: body.dbPassword,
    });
    return Response.json({ deployment: publicDeployment(deployment) }, { status: 201 });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not start deployment." },
      { status: 400 },
    );
  }
}
