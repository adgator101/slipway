import { verifyRegistrationResponse } from "@simplewebauthn/server";
import { isoBase64URL } from "@simplewebauthn/server/helpers";
import { NextResponse } from "next/server";
import {
  CHALLENGE_COOKIE,
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  canonicalOrigin,
  clearCookie,
  hasValidGate,
  hasValidSession,
  hiddenNotFound,
  isCanonicalAdminHost,
  readChallenge,
  requestOrigin,
  rpIDFor,
  sessionCookie,
} from "@/lib/admin-auth";
import { saveAdminCredential } from "@/lib/store";

function cookieValue(request: Request, name: string): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.match(new RegExp(`${name}=([^;]+)`))?.[1];
}

export async function POST(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  const gate = hasValidGate(cookieValue(request, GATE_COOKIE));
  const session = hasValidSession(cookieValue(request, SESSION_COOKIE));
  if (!gate && !session) {
    return hiddenNotFound();
  }
  const expectedChallenge = readChallenge(cookieValue(request, CHALLENGE_COOKIE), "register");
  if (!expectedChallenge) {
    return Response.json({ error: "Registration challenge expired." }, { status: 400 });
  }

  const origin = canonicalOrigin(requestOrigin(request));
  const body = await request.json();
  const verification = await verifyRegistrationResponse({
    response: body,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpIDFor(origin),
    requireUserVerification: true,
  });
  if (!verification.verified) {
    return Response.json({ error: "Passkey registration failed." }, { status: 400 });
  }

  const { credential } = verification.registrationInfo;
  await saveAdminCredential({
    id: credential.id,
    publicKey: isoBase64URL.fromBuffer(credential.publicKey),
    counter: credential.counter,
    transports: credential.transports,
    createdAt: new Date().toISOString(),
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie(origin));
  response.cookies.set(clearCookie(CHALLENGE_COOKIE, origin));
  return response;
}
