import { belongsToUsername } from "@/lib/account-scope";
import { readDeployment } from "@/lib/engine";
import { storeErrorResponse } from "@/lib/http";
import { publicDeployment } from "@/lib/store";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const username = new URL(request.url).searchParams.get("username") ?? "";
    const deployment = await readDeployment(id);
    if (!deployment || !belongsToUsername(deployment, username)) {
      return Response.json({ error: "Deployment not found." }, { status: 404 });
    }
    return Response.json({ deployment: publicDeployment(deployment) });
  } catch (error) {
    return storeErrorResponse(error, "Could not load deployment.");
  }
}
