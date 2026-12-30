import {
  SESSION_COOKIE,
  adminConfigured,
  hasValidSession,
  hiddenNotFound,
  isCanonicalAdminHost,
} from "@/lib/admin-auth";
import { buildAdminAnalytics } from "@/lib/analytics";
import { storeErrorResponse } from "@/lib/http";

function cookieValue(request: Request, name: string): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.match(new RegExp(`${name}=([^;]+)`))?.[1];
}

export async function GET(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request) || !hasValidSession(cookieValue(request, SESSION_COOKIE))) {
    return hiddenNotFound();
  }
  try {
    return Response.json(await buildAdminAnalytics());
  } catch (error) {
    return storeErrorResponse(error, "Could not load admin analytics.");
  }
}
