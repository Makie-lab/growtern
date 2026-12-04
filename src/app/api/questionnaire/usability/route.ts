import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, readJson } from "@/lib/http";
import { saveUsability } from "@/lib/study/service";

/** Part IV: the 10 SUS items and item 11, accepted only after the results were viewed. */
export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    await saveUsability(await getDb(), account.accountId, { sus: body.sus, item11: body.item11 });
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
