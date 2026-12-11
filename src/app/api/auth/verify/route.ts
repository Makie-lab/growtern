import { NextResponse } from "next/server";
import { clientKey, handler, rateLimit, readJson, sessionCookie } from "@/server/http";
import { createSession, publicAccount, verifyEmail } from "@/server/identity";

/** Confirms an email link. Migrated accounts also choose their password here. */
export const POST = handler(async ({ request, db }) => {
  rateLimit(`verify:${clientKey(request)}`, 20);
  const body = (await readJson(request)) as { token?: unknown; password?: unknown } | null;
  const account = await verifyEmail(db, body?.token, body?.password);
  const res = NextResponse.json({ account: publicAccount(account) });
  res.cookies.set(sessionCookie(await createSession(db, account.id)));
  return res;
});
