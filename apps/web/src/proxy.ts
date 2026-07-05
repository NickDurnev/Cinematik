import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

/**
 * Route guard. Next.js 16 renamed Middleware to Proxy: this file MUST be named
 * `proxy.ts` with a `proxy` export, or it will not run (a `middleware.ts` file
 * is silently ignored in Next 16).
 */

const PROTECTED_PREFIX = "/app";

function requireAuth(request: NextRequest) {
  const token = request.cookies.get("accessToken")?.value;

  if (!token) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Protect the authenticated app area.
  if (pathname.startsWith(PROTECTED_PREFIX)) {
    return requireAuth(request);
  }

  return NextResponse.next();
}

export default proxy;

export const config = {
  matcher: ["/((?!api|trpc|_next|_vercel|.*\\..*).*)"],
};
