import type { NextRequest } from "next/server";
import { changePassword } from "@/lib/auth/core";
import { accountFromRequest, setSessionCookie } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, rateLimit, readJson } from "@/lib/http";

/** Change the password. Every other session of the account is signed out. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "password", 5, 60_000);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    const session = await changePassword(await getDb(), account.accountId, {
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
      confirmPassword: body.confirmPassword,
    });
    const res = jsonOk({ ok: true });
    setSessionCookie(request, res, session);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
