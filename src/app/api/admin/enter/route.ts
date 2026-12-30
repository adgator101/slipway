import { NextResponse } from "next/server";
import {
  adminConfigured,
  clientKey,
  gateCookie,
  gateMatches,
  hiddenNotFound,
  isCanonicalAdminHost,
  rateLimit,
  requestOrigin,
} from "@/lib/admin-auth";

export async function GET(request: Request) {
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    return hiddenNotFound();
  }
  if (!rateLimit(`enter:${clientKey(request)}`, 8, 15 * 60 * 1000)) {
    return hiddenNotFound();
  }
  const gate = new URL(request.url).searchParams.get("gate") ?? "";
  if (!gateMatches(gate)) {
    return hiddenNotFound();
  }
  const origin = requestOrigin(request);
  const response = NextResponse.redirect(new URL("/admin", origin));
  const cookie = gateCookie(origin);
  response.cookies.set(cookie);
  return response;
}
