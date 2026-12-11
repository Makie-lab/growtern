import { NextResponse } from "next/server";
import { handler } from "@/server/http";
import { revokeShare } from "@/server/guidance";
import { requireRole } from "@/server/identity";

/** Learner withdraws an expert's access to a shared result. */
export const POST = handler<{ shareId: string }>(async ({ db, actor, params }) => {
  await revokeShare(db, requireRole(actor, ["learner"]), params.shareId);
  return NextResponse.json({ ok: true });
});
