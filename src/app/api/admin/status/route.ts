import {
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  hasValidGate,
  hasValidSession,
  hiddenNotFound,
  isCanonicalAdminHost,
} from "@/lib/admin-auth";
import { getAdmin } from "@/lib/store";

export async function GET(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  const cookie = request.headers.get("cookie") ?? "";
  const gate = cookie.match(new RegExp(`${GATE_COOKIE}=([^;]+)`))?.[1];
  const session = cookie.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`))?.[1];
  if (!hasValidGate(gate) && !hasValidSession(session)) {
    return hiddenNotFound();
  }
  const admin = await getAdmin();
  return Response.json({
    registered: admin.credentials.length > 0,
    session: hasValidSession(session),
  });
}
