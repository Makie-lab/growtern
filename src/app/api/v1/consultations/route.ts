import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { createRequest, expertForAccount, listExpertRequests, listLearnerRequests } from "@/server/guidance";
import { requireActor, requireVerifiedLearner } from "@/server/identity";

/** Learners see their own requests; experts see requests assigned to them. */
export const GET = handler(async ({ db, actor }) => {
  const account = requireActor(actor);
  if (account.role === "expert") {
    const expert = await expertForAccount(db, account.id);
    return NextResponse.json({ requests: expert ? await listExpertRequests(db, expert.id) : [] });
  }
  return NextResponse.json({ requests: await listLearnerRequests(db, account.id) });
});

/** Body: { expertId, message, preferredMode, shareAttemptId? } */
export const POST = handler(async ({ request, db, actor }) => {
  const account = requireVerifiedLearner(actor);
  return NextResponse.json(await createRequest(db, account, await readJson(request)), { status: 201 });
});
