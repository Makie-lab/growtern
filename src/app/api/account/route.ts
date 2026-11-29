import type { NextRequest } from "next/server";
import { deleteAccount, updateName } from "@/lib/auth/core";
import { accountFromRequest, clearSessionCookie } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, rateLimit, readJson } from "@/lib/http";
import { withdrawalOpen } from "@/lib/study/settings";

/** Change the name on the account. */
export async function PATCH(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    await updateName(await getDb(), account.accountId, body.fullName);
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

/** Delete the account and everything linked to it (the password must be confirmed). */
export async function DELETE(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "account-delete", 5, 60_000);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    // After data analysis starts (WITHDRAWAL_OPEN=no), the answers stay in the study data, unlinked.
    await deleteAccount(await getDb(), account.accountId, body.password, { keepResponses: !withdrawalOpen() });
    const res = jsonOk({ ok: true });
    clearSessionCookie(request, res);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
