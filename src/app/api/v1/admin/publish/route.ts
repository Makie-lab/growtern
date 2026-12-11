import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { audit } from "@/server/audit";
import { publishDraft } from "@/server/content";
import { ApiError } from "@/server/errors";
import { requireRole } from "@/server/identity";

/** Model reviewer publishes a draft. Body: { kind: "scoring_model" | "assessment_version", id } */
export const POST = handler(async ({ request, db, actor }) => {
  const reviewer = requireRole(actor, ["reviewer"]);
  const body = (await readJson(request)) as { kind?: unknown; id?: unknown } | null;
  if (body?.kind !== "scoring_model" && body?.kind !== "assessment_version") throw new ApiError(400, "Unknown kind");
  if (!Number.isInteger(body.id)) throw new ApiError(400, "id must be an integer");
  const kind = body.kind;
  const id = body.id as number;
  await db.transaction(async (tx) => {
    await publishDraft(tx, reviewer.id, kind, id);
    await audit(tx, { actorId: reviewer.id, action: `${kind}.publish`, resourceType: kind, resourceId: String(id), decision: "allow" });
  });
  return NextResponse.json({ ok: true });
});
