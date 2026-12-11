import { NextResponse } from "next/server";
import { handler } from "@/server/http";
import { audit } from "@/server/audit";
import { ApiError } from "@/server/errors";
import { requireRole } from "@/server/identity";
import { requeueJob } from "@/server/notifications/worker";

/** Returns a job from the review queue to the delivery queue. */
export const POST = handler<{ jobId: string }>(async ({ db, actor, params }) => {
  const admin = requireRole(actor, ["admin"]);
  if (!(await requeueJob(db, params.jobId))) throw new ApiError(404, "Job is not in the review queue");
  await audit(db, { actorId: admin.id, action: "job.requeue", resourceType: "notification_job", resourceId: params.jobId, decision: "allow" });
  return NextResponse.json({ ok: true });
});
