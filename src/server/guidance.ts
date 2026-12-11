/**
 * Guidance module (ADD §4.6 Consultation lifecycle / Sharing and reports, §6.4.2, §5.7; POC H3).
 *
 * - Requests go only to verified, active experts.
 * - States: pending → accepted | declined; accepted → completed; learner may cancel pending/accepted.
 *   Every transition records actor and time, and emits an outbox event.
 * - A learner may share one of their own submitted attempts with the assigned expert.
 *   Every report read checks ownership or an active grant and is audited.
 */
import type { Db, Queryable } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { audit } from "@/server/audit";
import { recordEvent } from "@/server/events";
import { isUuid, loadSubmittedAttempt, type SubmittedAttempt } from "@/server/assessments";
import type { Account } from "@/server/identity";
import type { PathwayId } from "@/data/assessment/pathways";

const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

export type RequestState = "pending" | "accepted" | "declined" | "completed" | "cancelled";
const TERMINAL: RequestState[] = ["declined", "completed", "cancelled"];

export interface ExpertProfile {
  id: string;
  accountId: string | null;
  pathway: PathwayId;
  name: string;
  title: string;
  location: string;
  yearsExperience: number;
  specialties: string[];
  credentials: string[];
  bio: string;
  languages: string[];
  sessionModes: ("Online" | "In-person")[];
  active: boolean;
  verified: boolean;
}

interface ExpertRow {
  id: string;
  account_id: string | null;
  pathway_id: PathwayId;
  name: string;
  title: string;
  location: string;
  years_experience: number;
  specialties: string[];
  credentials: string[];
  bio: string;
  languages: string[];
  session_modes: ("Online" | "In-person")[];
  active: boolean;
  verified_at: Date | string | null;
}

const toExpert = (r: ExpertRow): ExpertProfile => ({
  id: r.id,
  accountId: r.account_id,
  pathway: r.pathway_id,
  name: r.name,
  title: r.title,
  location: r.location,
  yearsExperience: r.years_experience,
  specialties: r.specialties,
  credentials: r.credentials,
  bio: r.bio,
  languages: r.languages,
  sessionModes: r.session_modes,
  active: r.active,
  verified: Boolean(r.verified_at),
});

export async function listExperts(db: Queryable, opts: { verifiedOnly: boolean; pathway?: PathwayId }): Promise<ExpertProfile[]> {
  const rows = (
    await db.query<ExpertRow>(
      `SELECT * FROM experts
        WHERE ($1::boolean = false OR (verified_at IS NOT NULL AND active))
          AND ($2::text IS NULL OR pathway_id = $2)
        ORDER BY pathway_id, name`,
      [opts.verifiedOnly, opts.pathway ?? null]
    )
  ).rows;
  return rows.map(toExpert);
}

export async function expertForAccount(db: Queryable, accountId: string): Promise<ExpertProfile | null> {
  const row = (await db.query<ExpertRow>("SELECT * FROM experts WHERE account_id = $1::uuid", [accountId])).rows[0];
  return row ? toExpert(row) : null;
}

// ── Consultation requests ─────────────────────────────────────────────────

export async function createRequest(db: Db, learner: Account, body: unknown): Promise<{ id: string; shareId: string | null }> {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.expertId !== "string") throw new ApiError(400, "Choose an expert");
  const message = typeof b.message === "string" ? b.message.trim() : "";
  if (message.length < 10 || message.length > 2000) throw new ApiError(400, "Message must be 10–2000 characters");
  const preferredMode = typeof b.preferredMode === "string" ? b.preferredMode : "Online";
  if (preferredMode !== "Online" && preferredMode !== "In-person") throw new ApiError(400, "Unknown session mode");
  const shareAttemptId = b.shareAttemptId ?? null;
  if (shareAttemptId !== null && !isUuid(shareAttemptId)) throw new ApiError(400, "Invalid attempt id");

  return db.transaction(async (tx) => {
    const expert = (await tx.query<ExpertRow>("SELECT * FROM experts WHERE id = $1", [b.expertId])).rows[0];
    if (!expert || !expert.verified_at || !expert.active) {
      throw new ApiError(422, "Requests can only be sent to verified experts");
    }
    if (!expert.session_modes.includes(preferredMode)) {
      throw new ApiError(400, `${expert.name} doesn't offer ${preferredMode} sessions`);
    }
    if (shareAttemptId) {
      const owned = (
        await tx.query(
          "SELECT 1 FROM assessment_attempts WHERE id = $1::uuid AND account_id = $2::uuid AND state = 'submitted'",
          [shareAttemptId, learner.id]
        )
      ).rows.length;
      if (!owned) throw new ApiError(422, "You can only share your own submitted results");
    }
    const id = (
      await tx.query<{ id: string }>(
        `INSERT INTO expert_requests (learner_id, expert_id, pathway_id, attempt_id, preferred_mode, message)
         VALUES ($1::uuid, $2, $3, $4::uuid, $5, $6) RETURNING id`,
        [learner.id, expert.id, expert.pathway_id, shareAttemptId, preferredMode, message]
      )
    ).rows[0].id;
    await tx.query(
      "INSERT INTO expert_request_transitions (request_id, from_state, to_state, actor_id) VALUES ($1::uuid, NULL, 'pending', $2::uuid)",
      [id, learner.id]
    );
    let shareId: string | null = null;
    if (shareAttemptId) {
      shareId = (
        await tx.query<{ id: string }>(
          `INSERT INTO result_shares (attempt_id, learner_id, expert_id, request_id) VALUES ($1::uuid, $2::uuid, $3, $4::uuid) RETURNING id`,
          [shareAttemptId, learner.id, expert.id, id]
        )
      ).rows[0].id;
    }
    await recordEvent(tx, { eventType: "ConsultationRequested", aggregateId: id, aggregateVersion: 1, data: { state: "pending" } });
    return { id, shareId };
  });
}

/** Applies one lifecycle transition, enforcing who may make it. */
export async function transitionRequest(db: Db, actor: Account, requestId: string, body: unknown): Promise<{ state: RequestState; revision: number }> {
  if (!isUuid(requestId)) throw new ApiError(400, "Invalid request id");
  const b = (body ?? {}) as Record<string, unknown>;
  const to = b.to as RequestState;
  if (!["accepted", "declined", "completed", "cancelled"].includes(to)) throw new ApiError(400, "Unknown target state");
  const note = typeof b.note === "string" ? b.note.trim().slice(0, 500) || null : null;

  return db.transaction(async (tx) => {
    const req = (
      await tx.query<{ id: string; learner_id: string; expert_id: string; state: RequestState; revision: number; expert_account: string | null }>(
        `SELECT r.id, r.learner_id, r.expert_id, r.state, r.revision, e.account_id AS expert_account
           FROM expert_requests r JOIN experts e ON e.id = r.expert_id WHERE r.id = $1::uuid FOR UPDATE OF r`,
        [requestId]
      )
    ).rows[0];
    const isLearner = req && req.learner_id === actor.id;
    const isExpert = req && actor.role === "expert" && req.expert_account === actor.id;
    if (!req || (!isLearner && !isExpert)) throw new ApiError(404, "Request not found");
    if (b.expectedRevision !== undefined && b.expectedRevision !== req.revision) {
      throw new ApiError(409, `Revision conflict: request is at revision ${req.revision}`);
    }
    if (TERMINAL.includes(req.state)) throw new ApiError(409, `This request is already ${req.state}`);

    const allowed =
      (isExpert && req.state === "pending" && (to === "accepted" || to === "declined")) ||
      (isExpert && req.state === "accepted" && to === "completed") ||
      (isLearner && (req.state === "pending" || req.state === "accepted") && to === "cancelled");
    if (!allowed) throw new ApiError(409, `Cannot move a ${req.state} request to ${to}`);

    const revision = req.revision + 1;
    await tx.query("UPDATE expert_requests SET state = $2, revision = $3, updated_at = now() WHERE id = $1::uuid", [req.id, to, revision]);
    await tx.query(
      "INSERT INTO expert_request_transitions (request_id, from_state, to_state, actor_id, note) VALUES ($1::uuid, $2, $3, $4::uuid, $5)",
      [req.id, req.state, to, actor.id, note]
    );
    if (to === "declined" || to === "cancelled") {
      // The expert no longer needs the learner's result.
      await tx.query("UPDATE result_shares SET revoked_at = now() WHERE request_id = $1::uuid AND revoked_at IS NULL", [req.id]);
    }
    await recordEvent(tx, {
      eventType: "ConsultationStateChanged",
      aggregateId: req.id,
      aggregateVersion: revision,
      data: { state: to, previousState: req.state },
    });
    return { state: to, revision };
  });
}

export interface RequestView {
  id: string;
  expertId: string;
  expertName: string;
  learnerName: string | null;
  pathway: PathwayId;
  preferredMode: string;
  message: string;
  state: RequestState;
  revision: number;
  createdAt: string;
  share: { id: string; attemptId: string; active: boolean } | null;
}

async function listRequests(db: Queryable, where: string, param: string): Promise<RequestView[]> {
  const rows = (
    await db.query<{
      id: string;
      expert_id: string;
      expert_name: string;
      learner_name: string | null;
      learner_email: string;
      pathway_id: PathwayId;
      preferred_mode: string;
      message: string;
      state: RequestState;
      revision: number;
      created_at: Date | string;
      share_id: string | null;
      share_attempt: string | null;
      share_revoked: Date | string | null;
    }>(
      `SELECT r.id, r.expert_id, e.name AS expert_name, a.full_name AS learner_name, a.email AS learner_email,
              r.pathway_id, r.preferred_mode, r.message, r.state, r.revision, r.created_at,
              s.id AS share_id, s.attempt_id AS share_attempt, s.revoked_at AS share_revoked
         FROM expert_requests r
         JOIN experts e ON e.id = r.expert_id
         JOIN accounts a ON a.id = r.learner_id
         LEFT JOIN result_shares s ON s.request_id = r.id
        WHERE ${where} = $1
        ORDER BY r.created_at DESC LIMIT 50`,
      [param]
    )
  ).rows;
  return rows.map((r) => ({
    id: r.id,
    expertId: r.expert_id,
    expertName: r.expert_name,
    learnerName: r.learner_name ?? r.learner_email,
    pathway: r.pathway_id,
    preferredMode: r.preferred_mode,
    message: r.message,
    state: r.state,
    revision: r.revision,
    createdAt: iso(r.created_at)!,
    share: r.share_id ? { id: r.share_id, attemptId: r.share_attempt!, active: !r.share_revoked } : null,
  }));
}

export const listLearnerRequests = (db: Queryable, learnerId: string) => listRequests(db, "r.learner_id::text", learnerId);
export const listExpertRequests = (db: Queryable, expertId: string) => listRequests(db, "r.expert_id", expertId);

export async function revokeShare(db: Queryable, learner: Account, shareId: string): Promise<void> {
  if (!isUuid(shareId)) throw new ApiError(400, "Invalid share id");
  const res = await db.query<{ id: string }>(
    "UPDATE result_shares SET revoked_at = now() WHERE id = $1::uuid AND learner_id = $2::uuid AND revoked_at IS NULL RETURNING id",
    [shareId, learner.id]
  );
  if (!res.rows.length) throw new ApiError(404, "Share not found or already revoked");
  await audit(db, { actorId: learner.id, action: "share.revoke", resourceType: "result_share", resourceId: shareId, decision: "allow" });
}

// ── Report access (ADD §4.6 Sharing and reports, TC13–TC14) ──────────────

/**
 * Authorizes and audits a read of a submitted attempt's report.
 * Owner → allow; expert with an active grant → allow; admin → 403 (no default access);
 * other expert → 403; other learner → 404; anonymous → 401.
 */
export async function authorizeReport(db: Queryable, actor: Account | null, attemptId: string): Promise<SubmittedAttempt> {
  const deny = async (status: number, reason: string, message: string): Promise<never> => {
    await audit(db, { actorId: actor?.id ?? null, action: "report.read", resourceType: "attempt", resourceId: attemptId, decision: "deny", reason });
    throw new ApiError(status, message);
  };
  if (!actor) return deny(401, "anonymous", "Sign in to view this report");
  const attempt = isUuid(attemptId) ? await loadSubmittedAttempt(db, attemptId) : null;
  if (!attempt) return deny(404, "not_found", "Report not found");

  if (attempt.accountId === actor.id) {
    await audit(db, { actorId: actor.id, action: "report.read", resourceType: "attempt", resourceId: attemptId, decision: "allow", reason: "owner" });
    return attempt;
  }
  if (actor.role === "expert") {
    const grant = (
      await db.query(
        `SELECT 1 FROM result_shares s JOIN experts e ON e.id = s.expert_id
          WHERE s.attempt_id = $1::uuid AND e.account_id = $2::uuid AND s.revoked_at IS NULL`,
        [attemptId, actor.id]
      )
    ).rows.length;
    if (grant) {
      await audit(db, { actorId: actor.id, action: "report.read", resourceType: "attempt", resourceId: attemptId, decision: "allow", reason: "share_grant" });
      return attempt;
    }
    return deny(403, "no_active_grant", "This result has not been shared with you");
  }
  if (actor.role === "admin" || actor.role === "reviewer") return deny(403, "no_default_access", "Administrators have no default access to results");
  return deny(404, "not_owner", "Report not found");
}

// ── Learning resources matched to gaps (ADD §4.3, §5.7 Scoring → Resources) ──

export interface MatchedResource {
  id: string;
  title: string;
  provider: string;
  url: string;
  category: string;
  isFree: boolean;
  competencyId: string;
}

export async function resourcesForCompetencies(db: Queryable, competencyIds: string[], perCompetency = 3): Promise<MatchedResource[]> {
  if (!competencyIds.length) return [];
  const rows = (
    await db.query<{ id: string; title: string; provider: string; url: string; category: string; is_free: boolean; competency_id: string }>(
      `SELECT r.id, r.title, r.provider, r.url, r.category, r.is_free, rc.competency_id
         FROM resource_competencies rc JOIN learning_resources r ON r.id = rc.resource_id
        WHERE rc.competency_id = ANY($1::text[]) AND r.status = 'active' AND r.reviewed_at IS NOT NULL
        ORDER BY rc.competency_id, r.is_free DESC, r.title`,
      [competencyIds]
    )
  ).rows;
  const counts = new Map<string, number>();
  return rows
    .filter((r) => {
      const n = (counts.get(r.competency_id) ?? 0) + 1;
      counts.set(r.competency_id, n);
      return n <= perCompetency;
    })
    .map((r) => ({ id: r.id, title: r.title, provider: r.provider, url: r.url, category: r.category, isFree: r.is_free, competencyId: r.competency_id }));
}
