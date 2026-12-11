import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { transitionRequest } from "@/server/guidance";
import { requireActor } from "@/server/identity";

/** Body: { to: "accepted" | "declined" | "completed" | "cancelled", expectedRevision?, note? } */
export const POST = handler<{ requestId: string }>(async ({ request, db, actor, params }) =>
  NextResponse.json(await transitionRequest(db, requireActor(actor), params.requestId, await readJson(request)))
);
