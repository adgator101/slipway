import { generateRegistrationOptions } from "@simplewebauthn/server";
import { NextResponse } from "next/server";
import {
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  bootstrapMatches,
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
  if (!rateLimit(`reg:${clientKey(request)}`, 10, 15 * 60 * 1000)) {
    return Response.json({ error: "Too many attempts." }, { status: 429 });
  }
  const gate = hasValidGate(cookieValue(request, GATE_COOKIE));
  const session = hasValidSession(cookieValue(request, SESSION_COOKIE));
  if (!gate && !session) {
    return hiddenNotFound();
  }

  const body = (await request.json().catch(() => ({}))) as { bootstrap?: string };
  const admin = await getAdmin();
  if (!session) {
    if (admin.credentials.length > 0) {
      return hiddenNotFound();
    }
    if (!bootstrapMatches(String(body.bootstrap ?? ""))) {
      return Response.json({ error: "Bootstrap secret is required to register the first passkey." }, { status: 401 });
    }
  }

  const origin = canonicalOrigin(requestOrigin(request));
  const options = await generateRegistrationOptions({
    rpName: "Slipway Admin",
    rpID: rpIDFor(origin),
    userName: "superadmin",
    userDisplayName: "Slipway superadmin",
    attestationType: "none",
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    excludeCredentials: admin.credentials.map((item) => ({
      id: item.id,
      transports: item.transports as never,
    })),
  });

  const response = NextResponse.json(options);
  response.cookies.set(challengeCookie(origin, options.challenge, "register"));
  return response;
}
