import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk } from "@/lib/http";
import { studyContext } from "@/lib/study/context";
import { submit } from "@/lib/study/service";

/** Submit Parts I to III. The server scores them with the stored model and keeps the results. */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    await submit(await getDb(), account.accountId, studyContext());
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
