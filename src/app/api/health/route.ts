import { probeAll } from "@/lib/health";
import { storeErrorResponse } from "@/lib/http";

export async function GET() {
  try {
    const health = await probeAll(false);
    return Response.json({ health });
  } catch (error) {
    return storeErrorResponse(error, "Could not load health.");
  }
}

export async function POST() {
  try {
    const health = await probeAll(true);
    return Response.json({ health });
  } catch (error) {
    return storeErrorResponse(error, "Could not refresh health.");
  }
}
