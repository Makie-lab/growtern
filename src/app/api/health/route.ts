import { NextResponse } from "next/server";
import { getDb } from "@/server/db";

/** Readiness probe (ADD §7.3 Health and shutdown): app is up and the database answers. */
export async function GET() {
  try {
    const db = await getDb();
    await db.query("SELECT 1");
    const jobs = (
      await db.query<{ due: number; review: number }>(
        `SELECT count(*) FILTER (WHERE state IN ('pending','retry_wait') AND next_attempt_at < now() - interval '5 minutes')::int AS due,
                count(*) FILTER (WHERE state = 'review')::int AS review FROM notification_jobs`
      )
    ).rows[0];
    return NextResponse.json({ status: "ok", database: db.kind, overdueJobs: jobs.due, reviewQueue: jobs.review });
  } catch {
    return NextResponse.json({ status: "unavailable" }, { status: 503 });
  }
}
