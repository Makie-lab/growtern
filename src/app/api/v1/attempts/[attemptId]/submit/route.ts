import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { submitAttempt } from "@/server/assessments";
import { requireActor } from "@/server/identity";
import { ApiError } from "@/server/errors";

/**
 * POST /api/v1/attempts/{attemptId}/submit — docs/api/openapi-tobe.yaml (ADD §6.6.1, §8.3).
 * Headers: Idempotency-Key (1–128). Body: { expectedRevision }. Retries return the original result.
 */
export const POST = handler<{ attemptId: string }>(async ({ request, db, actor, params }) => {
  const account = requireActor(actor);
  if (account.role !== "learner") throw new ApiError(403, "Only learners submit assessments");
  if (!account.emailVerified) throw new ApiError(403, "Verify your email address first");
  const correlationId = randomUUID();
  const outcome = await submitAttempt(db, account, params.attemptId, request.headers.get("idempotency-key"), await readJson(request), {
    correlationId,
  });
  return NextResponse.json(outcome.body, {
    status: outcome.status,
    headers: { "X-Correlation-Id": correlationId, ...(outcome.replayed ? { "Idempotent-Replayed": "true" } : {}) },
  });
});
