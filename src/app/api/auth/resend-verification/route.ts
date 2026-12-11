import { NextResponse } from "next/server";
import { handler, rateLimit } from "@/server/http";
import { requestVerificationEmail, requireActor } from "@/server/identity";

export const POST = handler(async ({ db, actor }) => {
  const account = requireActor(actor);
  rateLimit(`resend:${account.id}`, 3, 10 * 60_000);
  await requestVerificationEmail(db, account);
  return NextResponse.json({ ok: true });
});
