import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { setExpertStatus } from "@/server/admin";
import { requireRole } from "@/server/identity";

/** Body: { verified?, active?, accountEmail? } */
export const POST = handler<{ expertId: string }>(async ({ request, db, actor, params }) => {
  await setExpertStatus(db, requireRole(actor, ["admin"]), params.expertId, await readJson(request));
  return NextResponse.json({ ok: true });
});
