import { NextResponse } from "next/server";
import {
  CHALLENGE_COOKIE,
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  clearCookie,
  hiddenNotFound,
  isCanonicalAdminHost,
  requestOrigin,
} from "@/lib/admin-auth";

export async function POST(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  const origin = requestOrigin(request);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(clearCookie(SESSION_COOKIE, origin));
  response.cookies.set(clearCookie(GATE_COOKIE, origin));
  response.cookies.set(clearCookie(CHALLENGE_COOKIE, origin));
  return response;
}
