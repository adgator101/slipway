import { generateAuthenticationOptions } from "@simplewebauthn/server";
import { NextResponse } from "next/server";
import {
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  canonicalOrigin,
  challengeCookie,
  clientKey,
  hasValidGate,
  hasValidSession,
  hiddenNotFound,
  isCanonicalAdminHost,
  rateLimit,
  requestOrigin,
  rpIDFor,
} from "@/lib/admin-auth";
import { getAdmin } from "@/lib/store";

function cookieValue(request: Request, name: string): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.match(new RegExp(`${name}=([^;]+)`))?.[1];
}

export async function POST(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  if (!rateLimit(`login:${clientKey(request)}`, 12, 15 * 60 * 1000)) {
    return Response.json({ error: "Too many attempts." }, { status: 429 });
  }
  if (!hasValidGate(cookieValue(request, GATE_COOKIE)) && !hasValidSession(cookieValue(request, SESSION_COOKIE))) {
    return hiddenNotFound();
  }
  const admin = await getAdmin();
  if (admin.credentials.length === 0) {
    return Response.json({ error: "No passkey is registered yet." }, { status: 400 });
  }
  const origin = canonicalOrigin(requestOrigin(request));
  const options = await generateAuthenticationOptions({
    rpID: rpIDFor(origin),
    userVerification: "required",
    allowCredentials: admin.credentials.map((item) => ({
      id: item.id,
      transports: item.transports as never,
    })),
  });
  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie(origin, options.challenge, "login"));
  return response;
}
