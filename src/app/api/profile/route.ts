import { NextResponse } from "next/server";
import { handler, readJson } from "@/server/http";
import { requireActor, updateProfile } from "@/server/identity";

export const GET = handler(async ({ actor }) => NextResponse.json({ profile: requireActor(actor) }));

export const PUT = handler(async ({ request, db, actor }) => {
  const account = requireActor(actor);
  const body = (await readJson(request)) as Record<string, unknown> | null;
  return NextResponse.json({ profile: await updateProfile(db, account, body) });
});
