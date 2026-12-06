import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * Route guard. Next.js 16 renamed Middleware to Proxy: this file MUST be named
 * `proxy.ts` with a `proxy` export, or it will not run (a `middleware.ts` file
 * is silently ignored in Next 16). With the app under `src/`, it must live at
 * `src/proxy.ts`.
 *
 * Auth model: every login flow (email/password, sign-up, Google social) stores
 * a backend `accessToken` (short-lived JWT) + `refreshToken` via setAuthTokens.
 * The access token is what axios sends as the Bearer, so it is the real gate.
 * This is an *optimistic* guard (no signature verification — that happens on the
 * API): it lets a request through when the access token is present and not
 * expired, OR when a refresh token exists (the axios interceptor will silently
 * mint a new access token), and otherwise redirects to /login.
 */

const PROTECTED_PREFIX = "/app";

/** Read the `exp` claim (seconds) from a JWT payload, or null if not a JWT. */
function readJwtExp(token: string): number | null {
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  try {
    const payload = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const json = Buffer.from(payload, "base64").toString("utf8");
    const claims = JSON.parse(json) as { exp?: number };
    return typeof claims.exp === "number" ? claims.exp : null;
  } catch {
    return null;
  }
}

/** A token is usable if it's present and, when it's a JWT with `exp`, not expired. */
function isTokenUsable(token?: string): boolean {
  if (!token) {
    return false;
  }
  const exp = readJwtExp(token);
  if (exp === null) {
    // Opaque token (or no exp claim) — fall back to presence.
    return true;
  }
  return exp * 1000 > Date.now();
}

function isAuthenticated(request: NextRequest): boolean {
  const accessToken = request.cookies.get("accessToken")?.value;
  if (isTokenUsable(accessToken)) {
    return true;
  }
  // Access token missing/expired: still allow if a refresh token can renew it.
  const refreshToken = request.cookies.get("refreshToken")?.value;
  return isTokenUsable(refreshToken);
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect the authenticated app area.
  if (pathname.startsWith(PROTECTED_PREFIX) && !isAuthenticated(request)) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
