import { renderReport } from "@/lib/report";
import { getDb } from "@/server/db";
import { ApiError } from "@/server/errors";
import { currentActor } from "@/server/http";
import { authorizeReport } from "@/server/guidance";
import { getAccountById } from "@/server/identity";

/**
 * Printable report, generated on demand after authorization (ADR-08).
 * Owner, or an expert with an active sharing grant. Every decision is audited.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = await getDb();
  const actor = await currentActor(db);
  try {
    const attempt = await authorizeReport(db, actor, id);
    const owner = await getAccountById(db, attempt.accountId);
    const html = renderReport(owner?.fullName ?? owner?.email ?? "Growtern learner", attempt.submittedAt, attempt.result, attempt.versions);
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
      },
    });
  } catch (err) {
    const status = err instanceof ApiError ? err.status : 500;
    if (status === 401) {
      return Response.redirect(new URL(`/sign-in?redirect_url=${encodeURIComponent(`/reports/${id}`)}`, _request.url), 303);
    }
    return new Response(err instanceof ApiError ? err.message : "Something went wrong", {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}
