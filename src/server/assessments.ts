/**
 * Assessment module (ADD §4.6, §6.4.1, §6.6.1, §8.3; POC H1).
 *
 * - Drafts live on the server under the learner's account and carry a revision number,
 *   so they resume on any device and stale writes from another device are rejected (409).
 * - Submission follows openapi-tobe.yaml: Idempotency-Key + expectedRevision. The result,
 *   attempt state, retry record and AssessmentCompleted event commit in ONE transaction.
 * - Scoring always uses the question set and AHP model versions pinned on the attempt.
 */
import { createHash, randomUUID } from "node:crypto";
import type { Db, Queryable } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { recordEvent } from "@/server/events";
import { loadModel, loadQuestions, publishedVersions } from "@/server/content";
import type { Account } from "@/server/identity";
import { scoreWithModels, type Answers, type AssessmentResult } from "@/lib/scoring";
import { PATHWAY_IDS, isPathwayId, type PathwayId } from "@/data/assessment/pathways";
import type { PublicQuestion, Question } from "@/data/assessment/types";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : v == null ? null : String(v));

export function parsePathways(raw: unknown): PathwayId[] {
  const list = typeof raw === "string" ? raw.split(",") : Array.isArray(raw) ? raw : [];
  const requested = new Set(list.filter((p): p is string => typeof p === "string"));
  if (requested.size === 0) throw new ApiError(400, "Choose at least one pathway");
  if (![...requested].every(isPathwayId)) throw new ApiError(400, "Unknown pathway");
  return PATHWAY_IDS.filter((id) => requested.has(id));
}

interface AttemptRow {
  id: string;
  account_id: string;
  state: "draft" | "submitted";
  revision: number;
  pathway_key: string;
  flagged: string[];
  started_at: Date | string;
  submitted_at: Date | string | null;
  duration_seconds: number | null;
  overall_score: number | null;
  career_title: string | null;
  result: AssessmentResult | null;
  created_at: Date | string;
}

const ATTEMPT_COLUMNS = `id, account_id, state, revision, pathway_key, flagged, started_at, submitted_at, duration_seconds,
  overall_score::float8 AS overall_score, career_title, result, created_at`;

interface Pinned {
  pathwayId: PathwayId;
  assessmentVersionId: number;
  scoringModelId: number;
}

async function pinnedFor(db: Queryable, attemptId: string): Promise<Pinned[]> {
  const rows = (
    await db.query<{ pathway_id: PathwayId; assessment_version_id: number; scoring_model_id: number }>(
      "SELECT pathway_id, assessment_version_id, scoring_model_id FROM attempt_pathways WHERE attempt_id = $1::uuid",
      [attemptId]
    )
  ).rows;
  // Keep the canonical pathway order used everywhere in the UI.
  return PATHWAY_IDS.flatMap((id) => {
    const r = rows.find((x) => x.pathway_id === id);
    return r ? [{ pathwayId: id, assessmentVersionId: r.assessment_version_id, scoringModelId: r.scoring_model_id }] : [];
  });
}

async function questionsFor(db: Queryable, pinned: Pinned[]): Promise<Question[]> {
  return (await Promise.all(pinned.map((p) => loadQuestions(db, p.assessmentVersionId)))).flat();
}

async function answersFor(db: Queryable, attemptId: string): Promise<Answers> {
  const rows = (
    await db.query<{ question_id: string; selected_option: number }>(
      "SELECT question_id, selected_option FROM attempt_answers WHERE attempt_id = $1::uuid",
      [attemptId]
    )
  ).rows;
  return Object.fromEntries(rows.map((r) => [r.question_id, r.selected_option]));
}

async function ownedAttempt(db: Queryable, actor: Account, attemptId: string, lock = false): Promise<AttemptRow> {
  if (!isUuid(attemptId)) throw new ApiError(400, "Invalid attempt id");
  const row = (
    await db.query<AttemptRow>(`SELECT ${ATTEMPT_COLUMNS} FROM assessment_attempts WHERE id = $1::uuid${lock ? " FOR UPDATE" : ""}`, [
      attemptId,
    ])
  ).rows[0];
  // Another learner's attempt is indistinguishable from a missing one (404, TC12).
  if (!row || row.account_id !== actor.id) throw new ApiError(404, "Attempt not found");
  return row;
}

// ── Drafts ────────────────────────────────────────────────────────────────

export interface DraftView {
  id: string;
  revision: number;
  pathways: PathwayId[];
  answers: Answers;
  flagged: string[];
  startedAt: string;
  questions: PublicQuestion[];
}

/** Returns the learner's open draft for this pathway selection, creating it with the published versions. */
export async function openDraft(db: Db, actor: Account, pathways: PathwayId[]): Promise<DraftView> {
  const key = pathways.join(",");
  const id = await db.transaction(async (tx) => {
    const existing = (
      await tx.query<{ id: string }>(
        "SELECT id FROM assessment_attempts WHERE account_id = $1::uuid AND pathway_key = $2 AND state = 'draft'",
        [actor.id, key]
      )
    ).rows[0];
    if (existing) return existing.id;
    const versions = await publishedVersions(tx, pathways);
    const created = (
      await tx.query<{ id: string }>(
        `INSERT INTO assessment_attempts (account_id, pathway_key) VALUES ($1::uuid, $2)
         ON CONFLICT (account_id, pathway_key) WHERE state = 'draft' DO NOTHING RETURNING id`,
        [actor.id, key]
      )
    ).rows[0];
    if (!created) {
      return (
        await tx.query<{ id: string }>(
          "SELECT id FROM assessment_attempts WHERE account_id = $1::uuid AND pathway_key = $2 AND state = 'draft'",
          [actor.id, key]
        )
      ).rows[0].id;
    }
    for (const v of versions) {
      await tx.query(
        "INSERT INTO attempt_pathways (attempt_id, pathway_id, assessment_version_id, scoring_model_id) VALUES ($1::uuid, $2, $3, $4)",
        [created.id, v.pathwayId, v.assessmentVersionId, v.scoringModelId]
      );
    }
    return created.id;
  });
  return getDraft(db, actor, id);
}

export async function getDraft(db: Queryable, actor: Account, attemptId: string): Promise<DraftView> {
  const row = await ownedAttempt(db, actor, attemptId);
  if (row.state !== "draft") throw new ApiError(409, "Attempt is already submitted");
  const pinned = await pinnedFor(db, row.id);
  const questions = await questionsFor(db, pinned);
  return {
    id: row.id,
    revision: row.revision,
    pathways: pinned.map((p) => p.pathwayId),
    answers: await answersFor(db, row.id),
    flagged: row.flagged,
    startedAt: iso(row.started_at)!,
    // Answer keys never leave the server.
    questions: questions.map(({ answer: _a, ...q }) => (void _a, q)),
  };
}

/** Replaces the saved answers and flags of a draft. Requires the current revision. */
export async function saveDraft(db: Db, actor: Account, attemptId: string, body: unknown): Promise<{ revision: number }> {
  const { expectedRevision, answers: rawAnswers, flagged: rawFlagged } = (body ?? {}) as Record<string, unknown>;
  if (!Number.isInteger(expectedRevision) || (expectedRevision as number) < 0) {
    throw new ApiError(400, "expectedRevision must be an integer of 0 or more");
  }
  if (!rawAnswers || typeof rawAnswers !== "object" || Array.isArray(rawAnswers)) throw new ApiError(400, "answers must be an object");
  if (rawFlagged !== undefined && !Array.isArray(rawFlagged)) throw new ApiError(400, "flagged must be an array");

  return db.transaction(async (tx) => {
    const row = await ownedAttempt(tx, actor, attemptId, true);
    if (row.state !== "draft") throw new ApiError(409, "Attempt is already submitted");
    if (row.revision !== expectedRevision) {
      throw new ApiError(409, `Revision conflict: draft is at revision ${row.revision}`, { currentRevision: row.revision });
    }
    const pinned = await pinnedFor(tx, row.id);
    const questions = await questionsFor(tx, pinned);
    const byId = new Map(questions.map((q) => [q.id, q]));
    const versionOf = new Map(pinned.map((p) => [p.pathwayId, p.assessmentVersionId]));

    const entries = Object.entries(rawAnswers as Record<string, unknown>);
    for (const [qid, value] of entries) {
      const q = byId.get(qid);
      if (!q || !Number.isInteger(value) || (value as number) < 0 || (value as number) >= q.options.length) {
        throw new ApiError(422, "An answer does not match the questions of this attempt");
      }
    }
    const flagged = ((rawFlagged as unknown[]) ?? []).filter((f): f is string => typeof f === "string" && byId.has(f));

    await tx.query("DELETE FROM attempt_answers WHERE attempt_id = $1::uuid", [row.id]);
    if (entries.length) {
      const values: unknown[] = [];
      const tuples = entries.map(([qid, value], i) => {
        values.push(row.id, versionOf.get(byId.get(qid)!.pathway), qid, value);
        const b = i * 4;
        return `($${b + 1}::uuid, $${b + 2}, $${b + 3}, $${b + 4})`;
      });
      await tx.query(
        `INSERT INTO attempt_answers (attempt_id, assessment_version_id, question_id, selected_option) VALUES ${tuples.join(",")}`,
        values
      );
    }
    const next = row.revision + 1;
    await tx.query("UPDATE assessment_attempts SET revision = $2, flagged = $3, updated_at = now() WHERE id = $1::uuid", [
      row.id,
      next,
      JSON.stringify(flagged),
    ]);
    return { revision: next };
  });
}

/** "Start over": removes an unsubmitted draft. */
export async function discardDraft(db: Db, actor: Account, attemptId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const row = await ownedAttempt(tx, actor, attemptId, true);
    if (row.state !== "draft") throw new ApiError(409, "Submitted attempts cannot be discarded");
    await tx.query("DELETE FROM assessment_attempts WHERE id = $1::uuid", [row.id]);
  });
}

// ── Submission (POST /api/v1/attempts/{attemptId}/submit) ─────────────────

export interface SubmitResponse {
  attemptId: string;
  state: "submitted";
  overallScore: number;
}

export interface SubmitOutcome {
  status: 200;
  body: SubmitResponse;
  replayed: boolean;
}

export interface SubmitOptions {
  correlationId?: string;
  /** Test hook for TC6: fail after the result is written but before the event. */
  failAfterResultSave?: boolean;
}

export async function submitAttempt(
  db: Db,
  actor: Account,
  attemptId: string,
  idempotencyKey: string | null | undefined,
  body: unknown,
  options: SubmitOptions = {}
): Promise<SubmitOutcome> {
  if (!isUuid(attemptId)) throw new ApiError(400, "attemptId must be a UUID");
  if (typeof idempotencyKey !== "string" || idempotencyKey.length < 1 || idempotencyKey.length > 128) {
    throw new ApiError(400, "Idempotency-Key header of 1–128 characters is required");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new ApiError(400, "Request body must be a JSON object");
  const keys = Object.keys(body);
  const expectedRevision = (body as Record<string, unknown>).expectedRevision;
  if (keys.length !== 1 || keys[0] !== "expectedRevision" || !Number.isInteger(expectedRevision) || (expectedRevision as number) < 0) {
    throw new ApiError(400, "Body must contain only expectedRevision, an integer of 0 or more");
  }
  const requestHash = createHash("sha256").update(`${attemptId}:${expectedRevision}`).digest("hex");
  const correlationId = options.correlationId ?? randomUUID();

  return db.transaction(async (tx) => {
    // Row lock serialises concurrent submissions of the same attempt.
    const row = await ownedAttempt(tx, actor, attemptId, true);

    const previous = (
      await tx.query<{ request_hash: string; response: SubmitResponse }>(
        "SELECT request_hash, response FROM idempotency_keys WHERE account_id = $1::uuid AND operation = 'submit' AND key = $2",
        [actor.id, idempotencyKey]
      )
    ).rows[0];
    if (previous) {
      if (previous.request_hash !== requestHash) throw new ApiError(409, "Idempotency-Key was used for a different request");
      return { status: 200, body: previous.response, replayed: true };
    }
    if (row.state === "submitted") throw new ApiError(409, "Attempt is already submitted");
    if (row.revision !== expectedRevision) {
      throw new ApiError(409, `Revision conflict: draft is at revision ${row.revision}`, { currentRevision: row.revision });
    }

    const answers = await answersFor(tx, row.id);
    if (Object.keys(answers).length === 0) throw new ApiError(422, "Answer at least one question before submitting");

    const pinned = await pinnedFor(tx, row.id);
    const questions = await questionsFor(tx, pinned);
    const models = await Promise.all(pinned.map((p) => loadModel(tx, p.scoringModelId)));
    const result = scoreWithModels(models, questions, answers);
    const revision = row.revision + 1;

    await tx.query(
      `UPDATE assessment_attempts
          SET state = 'submitted', revision = $2, submitted_at = now(),
              duration_seconds = GREATEST(0, LEAST(86400, EXTRACT(EPOCH FROM now() - started_at)::int)),
              overall_score = $3, career_id = $4, career_title = $5, result = $6, updated_at = now()
        WHERE id = $1::uuid`,
      [row.id, revision, result.overallScore, result.careerPath.primary.id, result.careerPath.primary.title, JSON.stringify(result)]
    );
    if (options.failAfterResultSave) throw new Error("Injected failure after result save");

    const response: SubmitResponse = { attemptId: row.id, state: "submitted", overallScore: result.overallScore };
    await tx.query(
      `INSERT INTO idempotency_keys (account_id, operation, key, request_hash, status_code, response)
       VALUES ($1::uuid, 'submit', $2, $3, 200, $4)`,
      [actor.id, idempotencyKey, requestHash, JSON.stringify(response)]
    );
    await recordEvent(tx, {
      eventType: "AssessmentCompleted",
      aggregateId: row.id,
      aggregateVersion: revision,
      correlationId,
      data: { state: "submitted" },
    });
    return { status: 200, body: response, replayed: false };
  });
}

// ── Reading results ───────────────────────────────────────────────────────

export interface SubmittedAttempt {
  id: string;
  accountId: string;
  pathways: PathwayId[];
  answers: Answers;
  result: AssessmentResult;
  submittedAt: string;
  durationSeconds: number | null;
  questions: Question[];
  versions: { pathwayId: PathwayId; assessmentVersion: number; scoringModelVersion: number }[];
}

/** Loads a submitted attempt by id WITHOUT an access check. Callers must authorize first. */
export async function loadSubmittedAttempt(db: Queryable, attemptId: string): Promise<SubmittedAttempt | null> {
  if (!isUuid(attemptId)) return null;
  const row = (
    await db.query<AttemptRow>(`SELECT ${ATTEMPT_COLUMNS} FROM assessment_attempts WHERE id = $1::uuid AND state = 'submitted'`, [
      attemptId,
    ])
  ).rows[0];
  if (!row || !row.result) return null;
  const pinned = await pinnedFor(db, row.id);
  const versions = (
    await db.query<{ pathway_id: PathwayId; av: number; sm: number }>(
      `SELECT ap.pathway_id, v.version AS av, m.version AS sm FROM attempt_pathways ap
         JOIN assessment_versions v ON v.id = ap.assessment_version_id
         JOIN scoring_models m ON m.id = ap.scoring_model_id WHERE ap.attempt_id = $1::uuid`,
      [row.id]
    )
  ).rows;
  return {
    id: row.id,
    accountId: row.account_id,
    pathways: pinned.map((p) => p.pathwayId),
    answers: await answersFor(db, row.id),
    result: row.result,
    submittedAt: iso(row.submitted_at)!,
    durationSeconds: row.duration_seconds,
    questions: await questionsFor(db, pinned),
    versions: pinned.map((p) => {
      const v = versions.find((x) => x.pathway_id === p.pathwayId)!;
      return { pathwayId: p.pathwayId, assessmentVersion: v.av, scoringModelVersion: v.sm };
    }),
  };
}

export async function getOwnSubmittedAttempt(db: Queryable, actor: Account, attemptId: string): Promise<SubmittedAttempt | null> {
  const attempt = await loadSubmittedAttempt(db, attemptId);
  return attempt && attempt.accountId === actor.id ? attempt : null;
}

export interface AttemptSummary {
  id: string;
  pathways: PathwayId[];
  overall_score: number;
  career_title: string;
  created_at: string;
  total: number;
  correct: number;
  skipped: number;
}

export async function listAttempts(db: Queryable, accountId: string): Promise<AttemptSummary[]> {
  const rows = (
    await db.query<AttemptRow & { answered: number }>(
      `SELECT ${ATTEMPT_COLUMNS},
              (SELECT count(*)::int FROM attempt_answers aa WHERE aa.attempt_id = a.id) AS answered
         FROM assessment_attempts a
        WHERE account_id = $1::uuid AND state = 'submitted'
        ORDER BY submitted_at DESC LIMIT 50`,
      [accountId]
    )
  ).rows;
  return rows.map((r) => {
    const result = r.result!;
    const total = result.pathways.reduce((n, p) => n + p.total, 0);
    return {
      id: r.id,
      pathways: result.pathways.map((p) => p.pathway),
      overall_score: Number(r.overall_score),
      career_title: r.career_title ?? "",
      created_at: iso(r.submitted_at)!,
      total,
      correct: result.pathways.reduce((n, p) => n + p.correct, 0),
      skipped: total - r.answered,
    };
  });
}

/** Newest first; used for the combined career profile on the dashboard. */
export async function listAttemptResults(db: Queryable, accountId: string): Promise<AssessmentResult[]> {
  return (
    await db.query<{ result: AssessmentResult }>(
      `SELECT result FROM assessment_attempts WHERE account_id = $1::uuid AND state = 'submitted'
        ORDER BY submitted_at DESC LIMIT 50`,
      [accountId]
    )
  ).rows.map((r) => r.result);
}

/** Open drafts, so the learner can resume on any device. */
export async function listDrafts(db: Queryable, accountId: string) {
  return (
    await db.query<{ id: string; pathway_key: string; updated_at: Date | string; answered: number }>(
      `SELECT id, pathway_key, updated_at,
              (SELECT count(*)::int FROM attempt_answers aa WHERE aa.attempt_id = a.id) AS answered
         FROM assessment_attempts a WHERE account_id = $1::uuid AND state = 'draft' ORDER BY updated_at DESC`,
      [accountId]
    )
  ).rows.map((r) => ({ id: r.id, pathways: r.pathway_key.split(",") as PathwayId[], updatedAt: iso(r.updated_at)!, answered: r.answered }));
}
