import { readDeployment } from "@/lib/engine";
import { publicDeployment } from "@/lib/store";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const deployment = await readDeployment(id);
  if (!deployment) {
    return Response.json({ error: "Deployment not found." }, { status: 404 });
  }
  return Response.json({ deployment: publicDeployment(deployment) });
}
