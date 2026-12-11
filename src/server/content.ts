/**
 * Versioned assessment content and scoring models (ADD §4.6, §5.2, ADR-09).
 *
 * Question sets and AHP models are published as fixed versions. Attempts pin the
 * version ids, so later changes never alter an old result. Published rows are
 * protected by database triggers; publishing needs a reviewer and CR < 0.10.
 */
import { createHash } from "node:crypto";
import type { Queryable } from "@/server/db/client";
import { computeAhp, CONSISTENCY_THRESHOLD, fromUpperTriangle } from "@/lib/ahp";
import {
  ALGORITHM_VERSION,
  maxConsistencyRatio,
  scoringModelFromCode,
  type ScoringModel,
} from "@/lib/scoring";
import { questionBank } from "@/data/assessment";
import { PATHWAY_IDS, pathwayById, pathways, type PathwayId } from "@/data/assessment/pathways";
import type { Difficulty, Question } from "@/data/assessment/types";
import { ApiError } from "@/server/errors";

export const hashContent = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const questionHash = (questions: Question[]) =>
  hashContent(questions.map((q) => [q.id, q.competency, q.difficulty, q.prompt, q.options, q.answer]));

// Published versions are immutable, so caching them in memory is safe.
const questionCache = new Map<number, Question[]>();
const modelCache = new Map<number, ScoringModel>();

/** Creates reference data and version 1 of every question set and model; adds drafts when code changes. */
export async function seedContent(db: Queryable): Promise<void> {
  for (const p of pathways) {
    await db.query("INSERT INTO pathways (id, name) VALUES ($1, $2) ON CONFLICT (id) DO NOTHING", [p.id, p.name]);
    for (const c of p.competencies) {
      await db.query("INSERT INTO competencies (id, pathway_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING", [
        c.id,
        p.id,
        c.name,
      ]);
    }
  }

  for (const pathwayId of PATHWAY_IDS) {
    const questions = questionBank[pathwayId];
    const hash = questionHash(questions);
    const latest = (
      await db.query<{ id: number; version: number; content_hash: string }>(
        "SELECT id, version, content_hash FROM assessment_versions WHERE pathway_id = $1 ORDER BY version DESC LIMIT 1",
        [pathwayId]
      )
    ).rows[0];
    if (!latest || latest.content_hash !== hash) {
      // First version is published at bootstrap; later code changes become drafts for a reviewer.
      const status = latest ? "draft" : "published";
      const id = (
        await db.query<{ id: number }>(
          `INSERT INTO assessment_versions (pathway_id, version, status, content_hash, question_count, published_at)
           VALUES ($1, $2, $3, $4, $5, CASE WHEN $3 = 'published' THEN now() END) RETURNING id`,
          [pathwayId, (latest?.version ?? 0) + 1, status, hash, questions.length]
        )
      ).rows[0].id;
      let position = 0;
      for (const q of questions) {
        await db.query(
          `INSERT INTO assessment_questions
             (assessment_version_id, question_id, position, competency_id, difficulty, prompt, options, answer_index)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [id, q.id, ++position, q.competency, q.difficulty, q.prompt, JSON.stringify(q.options), q.answer]
        );
      }
    }

    const hasModel = (await db.query("SELECT 1 FROM scoring_models WHERE pathway_id = $1 LIMIT 1", [pathwayId])).rows.length;
    if (!hasModel) {
      const model = scoringModelFromCode(pathwayId);
      await db.query(
        `INSERT INTO scoring_models (pathway_id, version, status, algorithm_version, model, max_consistency_ratio, published_at)
         VALUES ($1, 1, 'published', $2, $3, $4, now())`,
        [pathwayId, ALGORITHM_VERSION, JSON.stringify(model), maxConsistencyRatio(model).toFixed(4)]
      );
    }
  }
}

export interface PinnedVersion {
  pathwayId: PathwayId;
  assessmentVersionId: number;
  scoringModelId: number;
}

/** Current published question set and model for each pathway. */
export async function publishedVersions(db: Queryable, ids: PathwayId[]): Promise<PinnedVersion[]> {
  const rows = (
    await db.query<{ pathway_id: PathwayId; av: number; sm: number }>(
      `SELECT p.id AS pathway_id,
              (SELECT id FROM assessment_versions WHERE pathway_id = p.id AND status = 'published') AS av,
              (SELECT id FROM scoring_models WHERE pathway_id = p.id AND status = 'published') AS sm
         FROM pathways p WHERE p.id = ANY($1::text[])`,
      [ids]
    )
  ).rows;
  return ids.map((id) => {
    const row = rows.find((r) => r.pathway_id === id);
    if (!row?.av || !row?.sm) throw new ApiError(503, `No published content for ${id}`);
    return { pathwayId: id, assessmentVersionId: row.av, scoringModelId: row.sm };
  });
}

export async function loadQuestions(db: Queryable, versionId: number): Promise<Question[]> {
  const cached = questionCache.get(versionId);
  if (cached) return cached;
  const rows = (
    await db.query<{
      question_id: string;
      pathway_id: PathwayId;
      competency_id: string;
      difficulty: number;
      prompt: string;
      options: string[];
      answer_index: number;
      status: string;
    }>(
      `SELECT q.question_id, v.pathway_id, q.competency_id, q.difficulty, q.prompt, q.options, q.answer_index, v.status
         FROM assessment_questions q JOIN assessment_versions v ON v.id = q.assessment_version_id
        WHERE q.assessment_version_id = $1 ORDER BY q.position`,
      [versionId]
    )
  ).rows;
  const questions = rows.map<Question>((r) => ({
    id: r.question_id,
    pathway: r.pathway_id,
    competency: r.competency_id,
    difficulty: r.difficulty as Difficulty,
    prompt: r.prompt,
    options: r.options,
    answer: r.answer_index,
  }));
  if (rows[0] && rows[0].status !== "draft") questionCache.set(versionId, questions);
  return questions;
}

export async function loadModel(db: Queryable, modelId: number): Promise<ScoringModel> {
  const cached = modelCache.get(modelId);
  if (cached) return cached;
  const row = (
    await db.query<{ model: ScoringModel; status: string }>("SELECT model, status FROM scoring_models WHERE id = $1", [modelId])
  ).rows[0];
  if (!row) throw new ApiError(500, "Scoring model missing");
  if (row.status !== "draft") modelCache.set(modelId, row.model);
  return row.model;
}

// ── Administration: drafts and publication ────────────────────────────────

/** Builds a new draft model from edited pairwise judgements (upper triangles). */
export function buildModel(pathwayId: PathwayId, judgements: number[][], careerJudgements: Record<string, number[][]>): ScoringModel {
  const base = pathwayById[pathwayId];
  const ahp = computeAhp(fromUpperTriangle(judgements));
  return {
    pathway: pathwayId,
    name: base.name,
    algorithmVersion: ALGORITHM_VERSION,
    judgements,
    competencies: base.competencies.map((c, i) => ({ id: c.id, name: c.name, weight: ahp.weights[i] })),
    consistencyRatio: ahp.consistencyRatio,
    careers: base.careers.map((c) => {
      const j = careerJudgements[c.id];
      if (!j) throw new ApiError(400, `Missing judgements for ${c.id}`);
      const careerAhp = computeAhp(fromUpperTriangle(j));
      return {
        id: c.id,
        title: c.title,
        description: c.description,
        judgements: j,
        weights: careerAhp.weights,
        consistencyRatio: careerAhp.consistencyRatio,
      };
    }),
  };
}

export async function createModelDraft(
  db: Queryable,
  actorId: string,
  pathwayId: PathwayId,
  judgements: number[][],
  careerJudgements: Record<string, number[][]>
) {
  let model: ScoringModel;
  try {
    model = buildModel(pathwayId, judgements, careerJudgements);
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError(400, err instanceof Error ? err.message : "Invalid judgements");
  }
  const next = (
    await db.query<{ v: number }>("SELECT COALESCE(MAX(version), 0) + 1 AS v FROM scoring_models WHERE pathway_id = $1", [pathwayId])
  ).rows[0].v;
  const row = (
    await db.query<{ id: number }>(
      `INSERT INTO scoring_models (pathway_id, version, status, algorithm_version, model, max_consistency_ratio, created_by)
       VALUES ($1, $2, 'draft', $3, $4, $5, $6::uuid) RETURNING id`,
      [pathwayId, next, ALGORITHM_VERSION, JSON.stringify(model), maxConsistencyRatio(model).toFixed(4), actorId]
    )
  ).rows[0];
  return { id: row.id, version: next, maxConsistencyRatio: maxConsistencyRatio(model) };
}

/** Reviewer publishes a draft. Retires the previous published version in the same transaction. */
export async function publishDraft(tx: Queryable, actorId: string, kind: "scoring_model" | "assessment_version", id: number) {
  const table = kind === "scoring_model" ? "scoring_models" : "assessment_versions";
  const row = (
    await tx.query<{ pathway_id: string; status: string; created_by: string | null; cr?: number }>(
      kind === "scoring_model"
        ? `SELECT pathway_id, status, created_by, max_consistency_ratio::float8 AS cr FROM scoring_models WHERE id = $1 FOR UPDATE`
        : `SELECT pathway_id, status, created_by FROM assessment_versions WHERE id = $1 FOR UPDATE`,
      [id]
    )
  ).rows[0];
  if (!row) throw new ApiError(404, "Version not found");
  if (row.status !== "draft") throw new ApiError(409, "Only drafts can be published");
  if (row.created_by && row.created_by === actorId) throw new ApiError(403, "A different reviewer must approve this version");
  if (kind === "scoring_model" && (row.cr ?? 1) >= CONSISTENCY_THRESHOLD) {
    throw new ApiError(422, `Consistency ratio ${row.cr?.toFixed(4)} is not below ${CONSISTENCY_THRESHOLD}`);
  }
  await tx.query(`UPDATE ${table} SET status = 'retired' WHERE pathway_id = $1 AND status = 'published'`, [row.pathway_id]);
  await tx.query(`UPDATE ${table} SET status = 'published', approved_by = $2::uuid, published_at = now() WHERE id = $1`, [id, actorId]);
}
