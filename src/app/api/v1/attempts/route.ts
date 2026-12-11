import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { listAttempts, listDrafts, openDraft, parsePathways } from "@/server/assessments";
import { requireActor, requireVerifiedLearner } from "@/server/identity";

/** The learner's submitted attempts and open drafts. */
export const GET = handler(async ({ db, actor }) => {
  const account = requireActor(actor);
  const [attempts, drafts] = await Promise.all([listAttempts(db, account.id), listDrafts(db, account.id)]);
  return NextResponse.json({ attempts, drafts });
});

/** Opens (or resumes) the account-owned draft for a pathway selection. */
export const POST = handler(async ({ request, db, actor }) => {
  const account = requireVerifiedLearner(actor);
  const body = (await readJson(request)) as { pathways?: unknown } | null;
  return NextResponse.json({ draft: await openDraft(db, account, parsePathways(body?.pathways)) });
});
