import { NextResponse, type NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { errorResponse, HttpError } from "@/lib/http";
import { exportMyData } from "@/lib/study/service";

/** "Download my data": everything stored about the signed-in account, as JSON (right of access). */
export async function GET(request: NextRequest) {
  try {
    const account = await accountFromRequest(request);
    if (!account) throw new HttpError("Sign in first.", 401);
    const data = await exportMyData(await getDb(), account.accountId);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="growtern-my-data.json"',
        "Cache-Control": "no-store",
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
