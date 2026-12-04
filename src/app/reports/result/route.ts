import { NextResponse, type NextRequest } from "next/server";
import { accountFromRequest } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { renderReport } from "@/lib/report";
import { loadState } from "@/lib/study/service";

export const dynamic = "force-dynamic";

// The strict Content-Security-Policy of this page (no scripts) is set in next.config.ts.
const HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

/** Printable report of the signed-in owner's results. There is no ID in the URL: only the owner's own results can be shown. */
export async function GET(request: NextRequest) {
  try {
    const account = await accountFromRequest(request);
    if (!account) {
      const url = new URL("/sign-in", request.url);
      url.searchParams.set("redirect_url", "/reports/result");
      return NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });
    }
    const state = await loadState(await getDb(), account.accountId);
    if (!state?.results) {
      return new NextResponse("No results yet. Submit Parts I to III of Questionnaire A first.", {
        status: 404,
        headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return new NextResponse(renderReport(state.results.result, state.row.submittedAt), {
      headers: { ...HEADERS, "Content-Type": "text/html; charset=utf-8" },
    });
  } catch (e) {
    console.error("[report] unexpected error:", e instanceof Error ? `${e.name}: ${e.message}` : e);
    return new NextResponse("Something went wrong.", { status: 500, headers: { ...HEADERS, "Content-Type": "text/plain; charset=utf-8" } });
  }
}
