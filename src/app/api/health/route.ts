import { probeAll } from "@/lib/health";
import { storeErrorResponse } from "@/lib/http";

export async function GET(request: Request) {
  try {
    const username = new URL(request.url).searchParams.get("username") ?? "";
    const health = await probeAll(false, username);
    return Response.json({ health });
  } catch (error) {
    return storeErrorResponse(error, "Could not load health.");
  }
}

export async function POST(request: Request) {
  try {
    const username = new URL(request.url).searchParams.get("username") ?? "";
    const health = await probeAll(true, username);
    return Response.json({ health });
  } catch (error) {
    return storeErrorResponse(error, "Could not refresh health.");
  }
}
