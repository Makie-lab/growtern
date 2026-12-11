import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { clientKey, handler, rateLimit, readJson, sessionCookie } from "@/server/http";
import { publicAccount, revokeSession, SESSION_COOKIE, signIn } from "@/server/identity";

/** Current session (or null). */
export const GET = handler(async ({ actor }) => NextResponse.json({ account: actor ? publicAccount(actor) : null }));

/** Sign in with email and password. */
export const POST = handler(async ({ request, db }) => {
  rateLimit(`signin:${clientKey(request)}`, 10);
  const body = (await readJson(request)) as { email?: unknown; password?: unknown } | null;
  const { account, token } = await signIn(db, body?.email, body?.password);
  const res = NextResponse.json({ account: publicAccount(account) });
  res.cookies.set(sessionCookie(token));
  return res;
});

/** Sign out: revokes the session server-side and clears the cookie. */
export const DELETE = handler(async ({ db }) => {
  await revokeSession(db, (await cookies()).get(SESSION_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
