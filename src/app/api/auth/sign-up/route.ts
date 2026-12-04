import type { NextRequest } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { assertSameOrigin, errorResponse, jsonOk, rateLimit, readJson } from "@/lib/http";
import { studyContext } from "@/lib/study/context";
import { signUpRespondent } from "@/lib/study/service";

/**
 * Create an account together with the study's consent and Part I (Demographic Profile):
 * { fullName, email, password, confirmPassword, consent, profile }. All of it is stored in
 * one transaction, or nothing is. Errors about the consent or Part I name the part ("part").
 */
export async function POST(request: NextRequest) {
  try {
    assertSameOrigin(request);
    rateLimit(request, "sign-up", 5, 60_000);
    const body = await readJson(request);
    const session = await signUpRespondent(
      await getDb(),
      {
        account: { fullName: body.fullName, email: body.email, password: body.password, confirmPassword: body.confirmPassword },
        consent: body.consent,
        profile: body.profile,
      },
      studyContext(),
    );
    const res = jsonOk({ account: { email: session.account.email, name: session.account.fullName } }, 201);
    setSessionCookie(request, res, session);
    return res;
  } catch (e) {
    return errorResponse(e);
  }
}
