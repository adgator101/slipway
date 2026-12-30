import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  GATE_COOKIE,
  SESSION_COOKIE,
  adminConfigured,
  hasValidGate,
  hasValidSession,
  isCanonicalAdminHost,
} from "@/lib/admin-auth";

function hidden() {
  return new NextResponse("Not found", { status: 404 });
}

export function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const adminPage = path === "/admin" || path.startsWith("/admin/");
  const adminApi = path.startsWith("/api/admin/");
  if (!adminPage && !adminApi) {
    return NextResponse.next();
  }
  if (!adminConfigured() || !isCanonicalAdminHost(request)) {
    const origin = process.env.SUPERADMIN_ORIGIN;
    if (adminPage && origin && request.nextUrl.hostname.endsWith("vercel.app")) {
      return NextResponse.redirect(new URL("/admin", origin));
    }
    return hidden();
  }

  const gate = hasValidGate(request.cookies.get(GATE_COOKIE)?.value);
  const session = hasValidSession(request.cookies.get(SESSION_COOKIE)?.value);
  const enter = path === "/api/admin/enter";
  if (!enter && !gate && !session) {
    return hidden();
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin", "/admin/:path*", "/api/admin/:path*"],
};
