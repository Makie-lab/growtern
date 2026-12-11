import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { setResourceStatus } from "@/server/admin";
import { requireRole } from "@/server/identity";

/** Body: { status: "active" | "retired" } */
export const POST = handler<{ resourceId: string }>(async ({ request, db, actor, params }) => {
  const body = (await readJson(request)) as { status?: unknown } | null;
  await setResourceStatus(db, requireRole(actor, ["admin"]), params.resourceId, body?.status);
  return NextResponse.json({ ok: true });
});
