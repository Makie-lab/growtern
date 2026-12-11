import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { setRole } from "@/server/admin";
import { requireRole } from "@/server/identity";

/** Body: { role } */
export const POST = handler<{ accountId: string }>(async ({ request, db, actor, params }) => {
  const admin = requireRole(actor, ["admin"]);
  const body = (await readJson(request)) as { role?: unknown } | null;
  await setRole(db, admin, params.accountId, body?.role);
  return NextResponse.json({ ok: true });
});
