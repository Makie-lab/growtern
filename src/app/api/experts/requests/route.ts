import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { insertExpertRequest } from "@/lib/db/repo";
import { sendExpertRequestEmails } from "@/lib/email";
import { assertSameOrigin, errorResponse, HttpError, jsonOk, rateLimit, readJson } from "@/lib/http";
import { studyMode } from "@/lib/study/settings";
import { expertById } from "@/data/experts";

const MODES = new Set(["Online", "In-person"]);

/**
 * Consultation request to a practitioner (outside the study). Turned off while
 * STUDY_MODE=on. A request never carries the user's questionnaire answers or results.
 */
export async function POST(request: NextRequest) {
  try {
    if (studyMode()) throw new HttpError("Not found.", 404);
    assertSameOrigin(request);
    rateLimit(request, "expert-request", 5, 60_000);
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const body = await readJson(request);
    const expert = typeof body.expertId === "string" ? expertById.get(body.expertId) : undefined;
    if (!expert) throw new HttpError("Unknown expert.", 400);
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (message.length < 10 || message.length > 2000) throw new HttpError("Message must be 10 to 2000 characters.", 400);
    const preferredMode = typeof body.preferredMode === "string" ? body.preferredMode : "Online";
    if (!MODES.has(preferredMode) || !expert.sessionModes.includes(preferredMode as "Online" | "In-person")) {
      throw new HttpError(`${expert.name} does not offer ${preferredMode} sessions.`, 400);
    }
    const requestId = randomUUID();
    await insertExpertRequest(await getDb(), { requestId, accountId: account.accountId, expertId: expert.id, preferredMode, message, now: new Date() });
    await sendExpertRequestEmails({ expert, userEmail: account.email, userName: account.name, message, preferredMode }).catch((err) =>
      console.error("[experts] e-mail placeholder failed", err instanceof Error ? err.message : err),
    );
    return jsonOk({ id: requestId }, 201);
  } catch (e) {
    return errorResponse(e);
  }
}
