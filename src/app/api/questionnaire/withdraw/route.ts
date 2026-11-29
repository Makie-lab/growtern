import type { NextRequest } from "next/server";
import { confirmPassword } from "@/lib/auth/core";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, rateLimit, readJson } from "@/lib/http";
import { studyContext } from "@/lib/study/context";
import { revokeExpertReview, withdraw } from "@/lib/study/service";

/**
 * { action: "withdraw", password }  withdraw from the study and delete the answers and results.
 * { action: "revoke-expert-review" } withdraw only the optional expert-review consent.
 */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "withdraw", 5, 60_000);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    const db = await getDb();
    if (body.action === "revoke-expert-review") {
      await revokeExpertReview(db, account.accountId);
      return jsonOk({ ok: true });
    }
    if (body.action !== "withdraw") throw new HttpError("Unknown action.", 400);
    await confirmPassword(db, account.accountId, body.password);
    await withdraw(db, account.accountId, studyContext());
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
