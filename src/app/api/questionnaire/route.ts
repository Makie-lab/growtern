import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, readJson } from "@/lib/http";
import { studyContext } from "@/lib/study/context";
import { saveConsent, savePart } from "@/lib/study/service";

const STEPS = ["consent", "part1", "part2", "part3", "part4"] as const;
type Step = (typeof STEPS)[number];

/** Save one step of Questionnaire A as a draft: { step, data }. */
export async function PUT(request: NextRequest) {
  try {
    assertSameOrigin(request);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    const step = body.step as Step;
    if (!STEPS.includes(step)) throw new HttpError("Unknown step.", 400);
    const db = await getDb();
    if (step === "consent") await saveConsent(db, account.accountId, body.data, studyContext());
    else await savePart(db, account.accountId, step, body.data);
    return jsonOk({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
