import { NextResponse } from "next/server";
import { VISITOR_COOKIE, clientKey, newVisitorId, rateLimit, requestOrigin } from "@/lib/admin-auth";
import { recordVisit } from "@/lib/analytics";

function cookieValue(request: Request, name: string): string | undefined {
  const cookie = request.headers.get("cookie") ?? "";
  return cookie.match(new RegExp(`${name}=([^;]+)`))?.[1];
}

export async function POST(request: Request) {
  if (!rateLimit(`collect:${clientKey(request)}`, 60, 60 * 1000)) {
    return NextResponse.json({ ok: true });
  }
  const body = (await request.json().catch(() => ({}))) as { path?: string };
  const path = String(body.path ?? "/").slice(0, 120);
  const existing = cookieValue(request, VISITOR_COOKIE);
  const fresh = !existing || !/^[a-f0-9]{32}$/.test(existing);
  const visitorId = fresh ? newVisitorId() : existing;
  await recordVisit(visitorId, path);
  const origin = requestOrigin(request);
  const response = NextResponse.json({ ok: true });
  if (fresh) {
    response.cookies.set({
      name: VISITOR_COOKIE,
      value: visitorId,
      httpOnly: true,
      secure: origin.startsWith("https://"),
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return response;
}
