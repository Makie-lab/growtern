import type { NextRequest } from "next/server";
import { signIn } from "@/lib/auth/core";
import { setSessionCookie } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, jsonOk, rateLimit, readJson } from "@/lib/http";

/** Sign in with e-mail and password. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "sign-in", 10, 60_000);
    const body = await readJson(request);
    const session = await signIn(await getDb(), { email: body.email, password: body.password });
    const res = jsonOk({ account: { email: session.account.email, name: session.account.fullName } });
    setSessionCookie(request, res, session);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
