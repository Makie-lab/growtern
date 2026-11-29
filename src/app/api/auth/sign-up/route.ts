import type { NextRequest } from "next/server";
import { signUp } from "@/lib/auth/core";
import { setSessionCookie } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, jsonOk, rateLimit, readJson } from "@/lib/http";

/** Create an account: full name, e-mail, password and password confirmation. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "sign-up", 5, 60_000);
    const body = await readJson(request);
    const session = await signUp(await getDb(), {
      fullName: body.fullName,
      email: body.email,
      password: body.password,
      confirmPassword: body.confirmPassword,
    });
    const res = jsonOk({ account: { email: session.account.email, name: session.account.fullName } }, 201);
    setSessionCookie(request, res, session);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
