import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const GATE_COOKIE = "slipway-admin-gate";
export const SESSION_COOKIE = "slipway-admin-session";
export const CHALLENGE_COOKIE = "slipway-admin-challenge";
export const VISITOR_COOKIE = "slipway-vid";

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const GATE_TTL_MS = 12 * 60 * 60 * 1000;
const CHALLENGE_TTL_MS = 5 * 60 * 1000;

type TokenPayload = {
  v: 1;
  kind: "gate" | "session" | "challenge";
  exp: number;
  challenge?: string;
  purpose?: "register" | "login";
};

function secret(): string {
  const value = process.env.SUPERADMIN_SESSION_SECRET ?? "";
  if (value.length < 32) {
    throw new Error("SUPERADMIN_SESSION_SECRET is not configured.");
  }
  return value;
}

export function adminConfigured(): boolean {
  return Boolean(
    (process.env.SUPERADMIN_SESSION_SECRET ?? "").length >= 32 &&
      (process.env.SUPERADMIN_GATE ?? "").length >= 24 &&
      (process.env.SUPERADMIN_BOOTSTRAP_SECRET ?? "").length >= 24,
  );
}

function encode(value: string): string {
  return Buffer.from(value).toString("base64url");
}

function decode(value: string): string {
  return Buffer.from(value, "base64url").toString("utf8");
}

function sign(payload: TokenPayload): string {
  const body = encode(JSON.stringify(payload));
  const mac = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${mac}`;
}

function readToken(token: string | undefined, kind: TokenPayload["kind"]): TokenPayload | null {
  if (!token || !adminConfigured()) {
    return null;
  }
  const [body, mac] = token.split(".");
  if (!body || !mac) {
    return null;
  }
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const left = Buffer.from(mac);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return null;
  }
  try {
    const payload = JSON.parse(decode(body)) as TokenPayload;
    if (payload.v !== 1 || payload.kind !== kind || payload.exp < Date.now()) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export function safeEqual(left: string, right: string): boolean {
  const a = createHmac("sha256", "slipway-compare").update(left).digest();
  const b = createHmac("sha256", "slipway-compare").update(right).digest();
  return timingSafeEqual(a, b);
}

export function gateMatches(candidate: string): boolean {
  const expected = process.env.SUPERADMIN_GATE ?? "";
  return Boolean(expected) && safeEqual(candidate, expected);
}

export function bootstrapMatches(candidate: string): boolean {
  const expected = process.env.SUPERADMIN_BOOTSTRAP_SECRET ?? "";
  return Boolean(expected) && safeEqual(candidate, expected);
}

export function canonicalOrigin(requestUrl: string): string {
  const url = new URL(requestUrl);
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
    return url.origin;
  }
  return (process.env.SUPERADMIN_ORIGIN || url.origin).replace(/\/$/, "");
}

export function rpIDFor(origin: string): string {
  return new URL(origin).hostname;
}

export function requestOrigin(request: Request): string {
  const url = new URL(request.url);
  const forwarded = request.headers.get("x-forwarded-host");
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  if (forwarded) {
    return `${proto}://${forwarded.split(",")[0]?.trim()}`;
  }
  return url.origin;
}

export function isCanonicalAdminHost(request: Request): boolean {
  const origin = requestOrigin(request);
  const host = new URL(origin).hostname;
  if (host === "localhost" || host === "127.0.0.1") {
    return true;
  }
  const canonical = process.env.SUPERADMIN_ORIGIN;
  if (!canonical) {
    return true;
  }
  return origin === canonical.replace(/\/$/, "");
}

function cookieSecure(origin: string): boolean {
  return origin.startsWith("https://");
}

export function gateCookie(origin: string) {
  return {
    name: GATE_COOKIE,
    value: sign({ v: 1, kind: "gate", exp: Date.now() + GATE_TTL_MS }),
    httpOnly: true,
    secure: cookieSecure(origin),
    sameSite: "strict" as const,
    path: "/",
    maxAge: Math.floor(GATE_TTL_MS / 1000),
  };
}

export function sessionCookie(origin: string) {
  return {
    name: SESSION_COOKIE,
    value: sign({ v: 1, kind: "session", exp: Date.now() + SESSION_TTL_MS }),
    httpOnly: true,
    secure: cookieSecure(origin),
    sameSite: "strict" as const,
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  };
}

export function challengeCookie(
  origin: string,
  challenge: string,
  purpose: "register" | "login",
) {
  return {
    name: CHALLENGE_COOKIE,
    value: sign({
      v: 1,
      kind: "challenge",
      exp: Date.now() + CHALLENGE_TTL_MS,
      challenge,
      purpose,
    }),
    httpOnly: true,
    secure: cookieSecure(origin),
    sameSite: "strict" as const,
    path: "/",
    maxAge: Math.floor(CHALLENGE_TTL_MS / 1000),
  };
}

export function clearCookie(name: string, origin: string) {
  return {
    name,
    value: "",
    httpOnly: true,
    secure: cookieSecure(origin),
    sameSite: "strict" as const,
    path: "/",
    maxAge: 0,
  };
}

export function hasValidGate(token: string | undefined): boolean {
  return Boolean(readToken(token, "gate"));
}

export function hasValidSession(token: string | undefined): boolean {
  return Boolean(readToken(token, "session"));
}

export function readChallenge(
  token: string | undefined,
  purpose: "register" | "login",
): string | null {
  const payload = readToken(token, "challenge");
  if (!payload || payload.purpose !== purpose || !payload.challenge) {
    return null;
  }
  return payload.challenge;
}

export async function currentAdminAccess(): Promise<{
  configured: boolean;
  gate: boolean;
  session: boolean;
}> {
  const jar = await cookies();
  return {
    configured: adminConfigured(),
    gate: hasValidGate(jar.get(GATE_COOKIE)?.value),
    session: hasValidSession(jar.get(SESSION_COOKIE)?.value),
  };
}

export function hiddenNotFound(): Response {
  return new Response("Not found", { status: 404 });
}

export function newVisitorId(): string {
  return randomBytes(16).toString("hex");
}

const attempts = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const current = attempts.get(key);
  if (!current || current.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (current.count >= limit) {
    return false;
  }
  current.count += 1;
  return true;
}

export function clientKey(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "unknown"
  );
}
