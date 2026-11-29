import { NextResponse, type NextRequest } from "next/server";

// Must match SESSION_COOKIE in src/lib/auth/session.ts (kept here so the proxy stays dependency-free).
const SESSION_COOKIE = "growtern_session";

/**
 * Convenience redirect to sign-in for pages that need an account. It only looks for the
 * cookie; every page and API route checks the session against the database itself.
 */
export function proxy(req: NextRequest) {
  if (!req.cookies.get(SESSION_COOKIE)?.value) {
    const url = new URL("/sign-in", req.url);
    url.searchParams.set("redirect_url", req.nextUrl.pathname + req.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/assessment/take/:path*",
    "/assessment/result/:path*",
    "/assessment/usability/:path*",
    "/reports/:path*",
  ],
};
