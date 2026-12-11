import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { discardDraft, getDraft, saveDraft } from "@/server/assessments";
import { requireVerifiedLearner } from "@/server/identity";

type P = { attemptId: string };

export const GET = handler<P>(async ({ db, actor, params }) =>
  NextResponse.json({ draft: await getDraft(db, requireVerifiedLearner(actor), params.attemptId) })
);

/** Saves the draft. Body: { expectedRevision, answers, flagged }. 409 on a stale revision. */
export const PUT = handler<P>(
  async ({ request, db, actor, params }) =>
    NextResponse.json(await saveDraft(db, requireVerifiedLearner(actor), params.attemptId, await readJson(request))),
  { writeLimitPerMinute: 240 }
);

export const DELETE = handler<P>(async ({ db, actor, params }) => {
  await discardDraft(db, requireVerifiedLearner(actor), params.attemptId);
  return NextResponse.json({ ok: true });
});
