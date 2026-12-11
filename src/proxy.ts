import { NextResponse, type NextRequest } from "next/server";

// Must match SESSION_COOKIE in src/server/identity.ts (kept here so the proxy stays dependency-free).
const SESSION_COOKIE = "growtern_app_session";

/**
 * Fast redirect for pages that need a session. This only checks that a cookie exists;
 * every page and API route still validates the session against the database.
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
  matcher: ["/dashboard/:path*", "/assessment/take/:path*", "/assessment/result/:path*", "/expert/:path*", "/admin/:path*"],
};
