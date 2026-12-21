import { readDeployment } from "@/lib/engine";
import { storeErrorResponse } from "@/lib/http";
import { publicDeployment } from "@/lib/store";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const deployment = await readDeployment(id);
    if (!deployment) {
      return Response.json({ error: "Deployment not found." }, { status: 404 });
    }
    return Response.json({ deployment: publicDeployment(deployment) });
  } catch (error) {
    return storeErrorResponse(error, "Could not load deployment.");
  }
}
