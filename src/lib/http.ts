import { NextResponse, type NextRequest } from "next/server";
import { dbMessage, isUserError } from "@/lib/sql";

/**
 * CSRF protection for state-changing requests: the browser must send an Origin (or Referer)
 * from this site. Session cookies are also SameSite=Lax.
 */
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin") ?? req.headers.get("referer");
  if (!origin) return false;
  try {
    const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function forbidden() {
  return NextResponse.json({ error: "Request blocked (wrong origin). Reload the page and try again." }, { status: 403 });
}

/** JSON error from a database exception: the procedure's message for expected errors, a generic one otherwise. */
export function dbError(e: unknown) {
  if (isUserError(e)) return NextResponse.json({ error: dbMessage(e) }, { status: 400 });
  console.error(e);
  return NextResponse.json({ error: "The database could not be reached or returned an error. Try again in a minute." }, { status: 500 });
}
