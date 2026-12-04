import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk } from "@/lib/http";
import { markViewed } from "@/lib/study/service";

/** Sent by the results page once it is shown in the browser; unlocks Part IV. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    await markViewed(await getDb(), account.accountId);
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
