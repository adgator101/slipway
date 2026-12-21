import { storeErrorResponse } from "@/lib/http";
import { buildOverview } from "@/lib/overview";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const probe = url.searchParams.get("probe") === "1";
    const overview = await buildOverview(probe);
    return Response.json(overview);
  } catch (error) {
    return storeErrorResponse(error, "Could not load overview.");
  }
}
