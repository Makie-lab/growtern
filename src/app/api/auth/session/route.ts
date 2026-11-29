import type { NextRequest } from "next/server";
import { signOut } from "@/lib/auth/core";
import { accountFromRequest, clearSessionCookie, sessionToken } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, jsonOk } from "@/lib/http";

/** The signed-in account (name and e-mail only), or null. */
export async function GET(request: NextRequest) {
  try {
    const account = await accountFromRequest(request);
    return jsonOk({ account: account ? { email: account.email, name: account.name } : null });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Sign out: the session is deleted on the server and the cookie is cleared. */
export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    await signOut(await getDb(), sessionToken(request));
    const res = jsonOk({ ok: true });
    clearSessionCookie(request, res);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
