import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, readJson } from "@/lib/http";
import { studyContext } from "@/lib/study/context";
import { savePart, startResponse } from "@/lib/study/service";

/**
 * Save one step of Questionnaire A: { step, data }.
 *   start        { consent, profile }: for an account without a response (for example after a withdrawal)
 *   profile      Part I, corrections until submission
 *   grades       Part II (draft)
 *   selfRatings  Part III (draft)
 */
const STEPS = ["start", "profile", "grades", "selfRatings"] as const;
type Step = (typeof STEPS)[number];

export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    const step = body.step as Step;
    if (!STEPS.includes(step)) throw new HttpError("Unknown step.", 400);
    const db = await getDb();
    if (step === "start") {
      const data = (body.data ?? {}) as Record<string, unknown>;
      await startResponse(db, account.accountId, { consent: data.consent, profile: data.profile }, studyContext());
    } else {
      await savePart(db, account.accountId, step, body.data);
    }
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
