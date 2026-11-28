import { NextResponse, type NextRequest } from "next/server";
import { getAccount } from "@/lib/account";
import { sendExpertRequestEmails } from "@/lib/email";
import { dbError, forbidden, sameOrigin } from "@/lib/http";
import { call } from "@/lib/sql";
import { expertById } from "@/data/experts";
import { pathwayById } from "@/data/assessment/pathways";

const MODES = new Set(["Online", "In-person"]);

/** Consultation request to a listed practitioner (GrowTern feature outside the study). */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return forbidden();
  const account = await getAccount();
  if (!account) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { expertId?: unknown; message?: unknown; preferredMode?: unknown } | null;
  const expert = typeof body?.expertId === "string" ? expertById.get(body.expertId) : undefined;
  if (!expert) return NextResponse.json({ error: "Unknown expert" }, { status: 400 });
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (message.length < 10 || message.length > 2000) return NextResponse.json({ error: "Message must be 10–2000 characters" }, { status: 400 });
  const preferredMode = typeof body?.preferredMode === "string" ? body.preferredMode : "Online";
  if (!MODES.has(preferredMode) || !expert.sessionModes.includes(preferredMode as "Online" | "In-person")) {
    return NextResponse.json({ error: `${expert.name} doesn't offer ${preferredMode} sessions` }, { status: 400 });
  }
  try {
    const row = await call<{ p_request_id: number }>("sp_request_consultation", [
      account.userId, expert.id, pathwayById[expert.pathway].code, preferredMode, message, null,
    ]);
    await sendExpertRequestEmails({ expert, userEmail: account.email, userName: account.name, preferredMode }).catch(() => undefined);
    return NextResponse.json({ id: row?.p_request_id }, { status: 201 });
  } catch (e) {
    return dbError(e);
  }
}
