/**
 * Prototype JSON → Canonical Data Model migration (ADD §5.6, §10.5; POC H4, TC15–TC16).
 *
 * Rules: keep IDs (legacy_key_map); migrated users are unverified and must claim their
 * history by email (no email-only linking); bad records go to migration_exceptions;
 * every attempt is re-scored with the pinned version-1 model and must match its stored
 * score; the simulated outbox is never queued; sample experts stay unverified.
 * Re-running the import skips records already mapped.
 */
import { randomUUID } from "node:crypto";
import type { Db, Queryable } from "@/server/db/client";
import { loadModel, loadQuestions } from "@/server/content";
import { scoreWithModels } from "@/lib/scoring";
import { PATHWAY_IDS, isPathwayId, type PathwayId } from "@/data/assessment/pathways";
import type { LegacyData } from "./legacyJson";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_TYPES = ["student", "graduate", "employee", "freelancer", "job_seeker"];
const STATES = ["pending", "accepted", "declined", "completed", "cancelled"];

export interface MigrationReport {
  batchId: string;
  profiles: { loaded: number; total: number };
  attempts: { loaded: number; total: number; rescored: number; mismatches: number };
  requests: { loaded: number; total: number };
  exceptions: number;
  outboxSkipped: number;
  alreadyMapped: number;
}

export async function importLegacy(db: Db, data: LegacyData): Promise<MigrationReport> {
  const batchId = randomUUID();
  const report: MigrationReport = {
    batchId,
    profiles: { loaded: 0, total: data.profiles.length },
    attempts: { loaded: 0, total: data.attempts.length, rescored: 0, mismatches: 0 },
    requests: { loaded: 0, total: data.expertRequests.length },
    exceptions: 0,
    outboxSkipped: data.outbox.length, // never queued for delivery
    alreadyMapped: 0,
  };

  const hold = async (tx: Queryable, type: string, id: unknown, reason: string, payload: unknown) => {
    report.exceptions++;
    await tx.query(
      "INSERT INTO migration_exceptions (batch_id, legacy_type, legacy_id, reason, payload) VALUES ($1::uuid, $2, $3, $4, $5)",
      [batchId, type, typeof id === "string" ? id : null, reason, JSON.stringify(payload ?? null)]
    );
  };
  const mapped = async (tx: Queryable, type: string, id: string) =>
    (await tx.query("SELECT 1 FROM legacy_key_map WHERE legacy_type = $1 AND legacy_id = $2", [type, id])).rows.length > 0;
  const map = (tx: Queryable, type: string, id: string) =>
    tx.query("INSERT INTO legacy_key_map (legacy_type, legacy_id, new_id, batch_id) VALUES ($1, $2, $2, $3::uuid)", [type, id, batchId]);

  // Version 1 of each pathway is the content and model the prototype used.
  const v1 = new Map<PathwayId, { av: number; sm: number }>();
  for (const id of PATHWAY_IDS) {
    const row = (
      await db.query<{ av: number; sm: number }>(
        `SELECT (SELECT id FROM assessment_versions WHERE pathway_id = $1 AND version = 1) AS av,
                (SELECT id FROM scoring_models WHERE pathway_id = $1 AND version = 1) AS sm`,
        [id]
      )
    ).rows[0];
    v1.set(id, row);
  }

  await db.transaction(async (tx) => {
    // ── Profiles ──
    const emailCount = new Map<string, number>();
    for (const p of data.profiles) {
      const e = String(p?.email ?? "").toLowerCase();
      emailCount.set(e, (emailCount.get(e) ?? 0) + 1);
    }
    for (const p of data.profiles) {
      if (typeof p?.user_id === "string" && (await mapped(tx, "profile", p.user_id))) {
        report.alreadyMapped++;
        continue;
      }
      const email = String(p?.email ?? "").trim().toLowerCase();
      if (!UUID.test(String(p?.user_id))) {
        await hold(tx, "profile", p?.user_id, "invalid_id", p);
        continue;
      }
      if (!EMAIL.test(email)) {
        await hold(tx, "profile", p.user_id, "invalid_email", p);
        continue;
      }
      if ((emailCount.get(email) ?? 0) > 1) {
        await hold(tx, "profile", p.user_id, "duplicate_email", p);
        continue;
      }
      if ((await tx.query("SELECT 1 FROM accounts WHERE email = $1 OR id = $2::uuid", [email, p.user_id])).rows.length) {
        await hold(tx, "profile", p.user_id, "already_registered_in_target", p);
        continue;
      }
      await tx.query(
        `INSERT INTO accounts (id, email, full_name, user_type, school_or_company, city, legacy_unclaimed, created_at, updated_at)
         VALUES ($1::uuid, $2, $3, $4, $5, $6, true, $7::timestamptz, $8::timestamptz)`,
        [
          p.user_id,
          email,
          p.full_name?.slice(0, 80) ?? null,
          USER_TYPES.includes(p.user_type) ? p.user_type : "student",
          p.school_or_company?.slice(0, 120) ?? null,
          p.city?.slice(0, 120) ?? null,
          p.created_at ?? new Date().toISOString(),
          p.updated_at ?? p.created_at ?? new Date().toISOString(),
        ]
      );
      await map(tx, "profile", p.user_id);
      report.profiles.loaded++;
    }

    // ── Attempts ──
    for (const a of data.attempts) {
      if (typeof a?.id === "string" && (await mapped(tx, "attempt", a.id))) {
        report.alreadyMapped++;
        continue;
      }
      if (!UUID.test(String(a?.id))) {
        await hold(tx, "attempt", a?.id, "invalid_id", a);
        continue;
      }
      if (!(await mapped(tx, "profile", String(a.user_id)))) {
        await hold(tx, "attempt", a.id, "orphan_or_unloaded_owner", a);
        continue;
      }
      const list = Array.isArray(a.pathways) ? a.pathways : [];
      if (!list.length || !list.every((p) => isPathwayId(p))) {
        await hold(tx, "attempt", a.id, "unknown_pathway", a);
        continue;
      }
      const pathways = PATHWAY_IDS.filter((id) => list.includes(id));
      const versions = pathways.map((p) => ({ pathwayId: p, ...v1.get(p)! }));
      const questions = (await Promise.all(versions.map((v) => loadQuestions(tx, v.av)))).flat();
      const byId = new Map(questions.map((q) => [q.id, q]));
      const answers = a.answers && typeof a.answers === "object" ? a.answers : {};
      const bad = Object.entries(answers).some(([qid, v]) => {
        const q = byId.get(qid);
        return !q || !Number.isInteger(v) || v < 0 || v >= q.options.length;
      });
      if (bad) {
        await hold(tx, "attempt", a.id, "answer_out_of_range", a);
        continue;
      }
      const models = await Promise.all(versions.map((v) => loadModel(tx, v.sm)));
      const rescored = scoreWithModels(models, questions, answers);
      report.attempts.rescored++;
      if (rescored.overallScore !== Number(a.overall_score) || rescored.overallScore !== a.result?.overallScore) {
        report.attempts.mismatches++;
        await hold(tx, "attempt", a.id, `score_mismatch: stored ${a.overall_score}, re-scored ${rescored.overallScore}`, a);
        continue;
      }
      await tx.query(
        `INSERT INTO assessment_attempts (id, account_id, state, revision, pathway_key, started_at, submitted_at, duration_seconds,
                                          overall_score, career_id, career_title, result, legacy, created_at, updated_at)
         VALUES ($1::uuid, $2::uuid, 'submitted', 1, $3, $4::timestamptz, $4::timestamptz, $5, $6, $7, $8, $9, true, $4::timestamptz, $4::timestamptz)`,
        [
          a.id,
          a.user_id,
          pathways.join(","),
          a.created_at,
          Number.isInteger(a.duration_seconds) ? Math.max(0, Math.min(86400, a.duration_seconds!)) : null,
          rescored.overallScore,
          rescored.careerPath.primary.id,
          rescored.careerPath.primary.title,
          JSON.stringify(rescored),
        ]
      );
      for (const v of versions) {
        await tx.query(
          "INSERT INTO attempt_pathways (attempt_id, pathway_id, assessment_version_id, scoring_model_id) VALUES ($1::uuid, $2, $3, $4)",
          [a.id, v.pathwayId, v.av, v.sm]
        );
      }
      for (const [qid, value] of Object.entries(answers)) {
        const av = v1.get(byId.get(qid)!.pathway)!.av;
        await tx.query(
          "INSERT INTO attempt_answers (attempt_id, assessment_version_id, question_id, selected_option) VALUES ($1::uuid, $2, $3, $4)",
          [a.id, av, qid, value]
        );
      }
      await map(tx, "attempt", a.id);
      report.attempts.loaded++;
    }

    // ── Expert requests ──
    for (const r of data.expertRequests) {
      if (typeof r?.id === "string" && (await mapped(tx, "expert_request", r.id))) {
        report.alreadyMapped++;
        continue;
      }
      if (!UUID.test(String(r?.id))) {
        await hold(tx, "expert_request", r?.id, "invalid_id", r);
        continue;
      }
      if (!(await mapped(tx, "profile", String(r.user_id)))) {
        await hold(tx, "expert_request", r.id, "orphan_or_unloaded_owner", r);
        continue;
      }
      const expert = (await tx.query<{ pathway_id: string }>("SELECT pathway_id FROM experts WHERE id = $1", [r.expert_id])).rows[0];
      if (!expert) {
        await hold(tx, "expert_request", r.id, "unknown_expert", r);
        continue;
      }
      if (!STATES.includes(r.status)) {
        await hold(tx, "expert_request", r.id, "unknown_status", r);
        continue;
      }
      const message = String(r.message ?? "").trim();
      if (message.length < 10 || message.length > 2000 || !["Online", "In-person"].includes(r.preferred_mode)) {
        await hold(tx, "expert_request", r.id, "invalid_fields", r);
        continue;
      }
      const attemptId = r.attempt_id && (await mapped(tx, "attempt", r.attempt_id)) ? r.attempt_id : null;
      await tx.query(
        `INSERT INTO expert_requests (id, learner_id, expert_id, pathway_id, attempt_id, preferred_mode, message, state, created_at, updated_at)
         VALUES ($1::uuid, $2::uuid, $3, $4, $5::uuid, $6, $7, $8, $9::timestamptz, $9::timestamptz)`,
        [r.id, r.user_id, r.expert_id, expert.pathway_id, attemptId, r.preferred_mode, message, r.status, r.created_at]
      );
      await tx.query(
        "INSERT INTO expert_request_transitions (request_id, from_state, to_state, actor_id, note, at) VALUES ($1::uuid, NULL, $2, NULL, 'migrated from prototype', $3::timestamptz)",
        [r.id, r.status, r.created_at]
      );
      // Prototype requests had no explicit sharing grant, so none is created here.
      await map(tx, "expert_request", r.id);
      report.requests.loaded++;
    }
  });

  return report;
}
