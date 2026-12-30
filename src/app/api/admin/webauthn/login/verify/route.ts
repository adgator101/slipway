import { verifyAuthenticationResponse } from "@simplewebauthn/server";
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
import { getAdmin, updateAdminCounter } from "@/lib/store";

function cookieValue(request: Request, name: string): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.match(new RegExp(`${name}=([^;]+)`))?.[1];
}

export async function POST(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  if (!hasValidGate(cookieValue(request, GATE_COOKIE)) && !hasValidSession(cookieValue(request, SESSION_COOKIE))) {
    return hiddenNotFound();
  }
  const expectedChallenge = readChallenge(cookieValue(request, CHALLENGE_COOKIE), "login");
  if (!expectedChallenge) {
    return Response.json({ error: "Login challenge expired." }, { status: 400 });
  }
  const body = (await request.json()) as { id?: string };
  const admin = await getAdmin();
  const stored = admin.credentials.find((item) => item.id === body.id);
  if (!stored) {
    return Response.json({ error: "Unknown passkey." }, { status: 400 });
  }

  const origin = canonicalOrigin(requestOrigin(request));
  const verification = await verifyAuthenticationResponse({
    response: body as never,
    expectedChallenge,
    expectedOrigin: origin,
    expectedRPID: rpIDFor(origin),
    requireUserVerification: true,
    credential: {
      id: stored.id,
      publicKey: isoBase64URL.toBuffer(stored.publicKey),
      counter: stored.counter,
      transports: stored.transports as never,
    },
  });
  if (!verification.verified) {
    return Response.json({ error: "Passkey login failed." }, { status: 400 });
  }
  await updateAdminCounter(stored.id, verification.authenticationInfo.newCounter);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(sessionCookie(origin));
  response.cookies.set(clearCookie(CHALLENGE_COOKIE, origin));
  return response;
}
