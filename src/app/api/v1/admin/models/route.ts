import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { audit } from "@/server/audit";
import { createModelDraft } from "@/server/content";
import { ApiError } from "@/server/errors";
import { requireRole } from "@/server/identity";
import { isPathwayId } from "@/data/assessment/pathways";

/** Creates a draft AHP model. Body: { pathwayId, judgements, careerJudgements: { [careerId]: number[][] } } */
export const POST = handler(async ({ request, db, actor }) => {
  const staff = requireRole(actor, ["admin", "reviewer"]);
  const body = (await readJson(request)) as { pathwayId?: unknown; judgements?: unknown; careerJudgements?: unknown } | null;
  if (typeof body?.pathwayId !== "string" || !isPathwayId(body.pathwayId)) throw new ApiError(400, "Unknown pathway");
  if (!Array.isArray(body.judgements) || !body.careerJudgements || typeof body.careerJudgements !== "object") {
    throw new ApiError(400, "judgements and careerJudgements are required");
  }
  const draft = await createModelDraft(
    db,
    staff.id,
    body.pathwayId,
    body.judgements as number[][],
    body.careerJudgements as Record<string, number[][]>
  );
  await audit(db, { actorId: staff.id, action: "model.draft", resourceType: "scoring_model", resourceId: String(draft.id), decision: "allow" });
  return NextResponse.json(draft, { status: 201 });
});
