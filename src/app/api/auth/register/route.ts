import { NextResponse } from "next/server";
import { clientKey, handler, rateLimit, readJson, sessionCookie } from "@/server/http";
import { createSession, publicAccount, register } from "@/server/identity";

/** Create an account. A verification email is queued through the outbox. */
export const POST = handler(async ({ request, db }) => {
  rateLimit(`register:${clientKey(request)}`, 10);
  const body = (await readJson(request)) as Record<string, unknown> | null;
  const { account, claimPending } = await register(db, {
    email: body?.email,
    password: body?.password,
    fullName: body?.name,
    privacyConsent: body?.privacyConsent,
  });
  if (claimPending) {
    // Migrated prototype account: no session until the owner proves control of the mailbox.
    return NextResponse.json(
      { claimPending: true, message: "We found your earlier Growtern history. Check your email for a link to claim it." },
      { status: 202 }
    );
  }
  const res = NextResponse.json({ account: publicAccount(account) }, { status: 201 });
  res.cookies.set(sessionCookie(await createSession(db, account.id)));
  return res;
});
