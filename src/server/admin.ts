/**
 * Administration (ADD §2.6 administrator dashboard, §4.4 stakeholder matrix, §5.4 reporting).
 * Admins manage roles, expert verification, resources and the notification review queue.
 * Model reviewers publish content and AHP versions. Neither gets routine access to answers.
 * Platform reporting is de-identified and suppresses cohorts smaller than 10.
 */
import type { Db, Queryable } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { audit } from "@/server/audit";
import type { Account, Role } from "@/server/identity";

export const MIN_COHORT = 10;
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

export async function adminOverview(db: Queryable) {
  const [accounts, experts, assessmentVersions, models, jobStats, reviewJobs, exceptions, auditLog, aggregates, consultations] =
    await Promise.all([
      db.query<{ id: string; email: string; full_name: string | null; role: Role; email_verified_at: unknown; legacy_unclaimed: boolean; created_at: unknown }>(
        "SELECT id, email, full_name, role, email_verified_at, legacy_unclaimed, created_at FROM accounts ORDER BY role, created_at DESC LIMIT 200"
      ),
      db.query<{ id: string; name: string; pathway_id: string; account_email: string | null; verified_at: unknown; active: boolean }>(
        `SELECT e.id, e.name, e.pathway_id, a.email AS account_email, e.verified_at, e.active
           FROM experts e LEFT JOIN accounts a ON a.id = e.account_id ORDER BY e.pathway_id, e.name`
      ),
      db.query<{ id: number; pathway_id: string; version: number; status: string; question_count: number; published_at: unknown }>(
        "SELECT id, pathway_id, version, status, question_count, published_at FROM assessment_versions ORDER BY pathway_id, version DESC"
      ),
      db.query<{ id: number; pathway_id: string; version: number; status: string; max_cr: number; created_by_email: string | null; approved_by_email: string | null; published_at: unknown }>(
        `SELECT m.id, m.pathway_id, m.version, m.status, m.max_consistency_ratio::float8 AS max_cr,
                c.email AS created_by_email, r.email AS approved_by_email, m.published_at
           FROM scoring_models m LEFT JOIN accounts c ON c.id = m.created_by LEFT JOIN accounts r ON r.id = m.approved_by
          ORDER BY m.pathway_id, m.version DESC`
      ),
      db.query<{ state: string; n: number }>("SELECT state, count(*)::int AS n FROM notification_jobs GROUP BY state"),
      db.query<{ id: string; template: string; attempts: number; last_error: string | null; updated_at: unknown }>(
        "SELECT id, template, attempts, last_error, updated_at FROM notification_jobs WHERE state = 'review' ORDER BY updated_at DESC LIMIT 50"
      ),
      db.query<{ id: number; legacy_type: string; legacy_id: string | null; reason: string; created_at: unknown }>(
        "SELECT id, legacy_type, legacy_id, reason, created_at FROM migration_exceptions WHERE resolved_at IS NULL ORDER BY id DESC LIMIT 100"
      ),
      db.query<{ id: number; actor_email: string | null; action: string; resource_type: string; resource_id: string | null; decision: string; reason: string | null; at: unknown }>(
        `SELECT l.id, a.email AS actor_email, l.action, l.resource_type, l.resource_id, l.decision, l.reason, l.at
           FROM access_audit l LEFT JOIN accounts a ON a.id = l.actor_id ORDER BY l.id DESC LIMIT 50`
      ),
      db.query<{ pathway: string; n: number; avg: number | null }>(
        `SELECT p->>'pathway' AS pathway, count(*)::int AS n, avg((p->>'ahpScore')::float8) AS avg
           FROM assessment_attempts a, jsonb_array_elements(a.result->'pathways') p
          WHERE a.state = 'submitted' GROUP BY 1 ORDER BY 1`
      ),
      db.query<{ state: string; n: number }>("SELECT state, count(*)::int AS n FROM expert_requests GROUP BY state"),
    ]);

  return {
    accounts: accounts.rows.map((a) => ({
      id: a.id,
      email: a.email,
      name: a.full_name,
      role: a.role,
      verified: Boolean(a.email_verified_at),
      legacyUnclaimed: a.legacy_unclaimed,
      createdAt: iso(a.created_at)!,
    })),
    experts: experts.rows.map((e) => ({
      id: e.id,
      name: e.name,
      pathway: e.pathway_id,
      accountEmail: e.account_email,
      verified: Boolean(e.verified_at),
      active: e.active,
    })),
    assessmentVersions: assessmentVersions.rows.map((v) => ({ ...v, published_at: iso(v.published_at) })),
    models: models.rows.map((m) => ({ ...m, published_at: iso(m.published_at) })),
    jobStats: Object.fromEntries(jobStats.rows.map((r) => [r.state, r.n])) as Record<string, number>,
    reviewJobs: reviewJobs.rows.map((j) => ({ ...j, updated_at: iso(j.updated_at) })),
    exceptions: exceptions.rows.map((e) => ({ ...e, created_at: iso(e.created_at) })),
    auditLog: auditLog.rows.map((l) => ({ ...l, at: iso(l.at) })),
    // De-identified aggregates with small-cohort suppression.
    aggregates: aggregates.rows.map((r) => ({
      pathway: r.pathway,
      results: r.n >= MIN_COHORT ? r.n : null,
      averageAhpScore: r.n >= MIN_COHORT && r.avg !== null ? Math.round(r.avg * 10) / 10 : null,
    })),
    consultations: Object.fromEntries(consultations.rows.map((r) => [r.state, r.n])) as Record<string, number>,
  };
}

export type AdminOverview = Awaited<ReturnType<typeof adminOverview>>;

export async function setRole(db: Queryable, admin: Account, accountId: string, role: unknown) {
  if (!["learner", "expert", "reviewer", "admin"].includes(role as string)) throw new ApiError(400, "Unknown role");
  if (accountId === admin.id) throw new ApiError(409, "You cannot change your own role");
  const res = await db.query("UPDATE accounts SET role = $2, updated_at = now() WHERE id = $1::uuid RETURNING id", [accountId, role]);
  if (!res.rows.length) throw new ApiError(404, "Account not found");
  // Existing sessions pick up the new role on the next request because sessions are resolved per request.
  await audit(db, { actorId: admin.id, action: `role.set:${role}`, resourceType: "account", resourceId: accountId, decision: "allow" });
}

export async function setExpertStatus(db: Db, admin: Account, expertId: string, body: unknown) {
  const b = (body ?? {}) as { verified?: unknown; active?: unknown; accountEmail?: unknown };
  await db.transaction(async (tx) => {
    const expert = (await tx.query<{ id: string; account_id: string | null }>("SELECT id, account_id FROM experts WHERE id = $1 FOR UPDATE", [expertId])).rows[0];
    if (!expert) throw new ApiError(404, "Expert not found");
    let accountId = expert.account_id;
    if (typeof b.accountEmail === "string" && b.accountEmail.trim()) {
      const acc = (
        await tx.query<{ id: string; role: string; email_verified_at: unknown }>("SELECT id, role, email_verified_at FROM accounts WHERE email = $1", [
          b.accountEmail.trim().toLowerCase(),
        ])
      ).rows[0];
      if (!acc || !acc.email_verified_at) throw new ApiError(422, "Link a verified account");
      accountId = acc.id;
      await tx.query("UPDATE accounts SET role = 'expert', updated_at = now() WHERE id = $1::uuid AND role = 'learner'", [acc.id]);
      await tx.query("UPDATE experts SET account_id = $2::uuid WHERE id = $1", [expertId, accountId]);
    }
    if (b.verified === true) {
      if (!accountId) throw new ApiError(422, "Link the expert to a verified account before verifying");
      await tx.query("UPDATE experts SET verified_at = now(), verified_by = $2::uuid WHERE id = $1", [expertId, admin.id]);
    } else if (b.verified === false) {
      await tx.query("UPDATE experts SET verified_at = NULL, verified_by = NULL WHERE id = $1", [expertId]);
    }
    if (typeof b.active === "boolean") await tx.query("UPDATE experts SET active = $2 WHERE id = $1", [expertId, b.active]);
    await audit(tx, {
      actorId: admin.id,
      action: `expert.update:${JSON.stringify({ verified: b.verified, active: b.active, linked: Boolean(b.accountEmail) })}`,
      resourceType: "expert",
      resourceId: expertId,
      decision: "allow",
    });
  });
}

export async function setResourceStatus(db: Queryable, admin: Account, resourceId: string, status: unknown) {
  if (status !== "active" && status !== "retired") throw new ApiError(400, "Status must be active or retired");
  const res = await db.query(
    "UPDATE learning_resources SET status = $2, reviewed_at = now(), reviewed_by = $3::uuid WHERE id = $1 RETURNING id",
    [resourceId, status, admin.id]
  );
  if (!res.rows.length) throw new ApiError(404, "Resource not found");
}

export async function listResources(db: Queryable) {
  return (
    await db.query<{ id: string; title: string; provider: string; url: string; status: string; competencies: string[] }>(
      `SELECT r.id, r.title, r.provider, r.url, r.status, array_agg(rc.competency_id ORDER BY rc.competency_id) AS competencies
         FROM learning_resources r LEFT JOIN resource_competencies rc ON rc.resource_id = r.id
        GROUP BY r.id ORDER BY r.title`
    )
  ).rows;
}
