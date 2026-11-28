/**
 * Questionnaire A (Appendix D) and its results, read from the Microsoft SQL views.
 * Writes go through the stored procedures in src/app/api/questionnaire/route.ts.
 */
import { q, q1 } from "@/lib/sql";
import { pathwayByCode, type PathwayCode } from "@/data/assessment/pathways";

export interface Competency {
  competency_id: number;
  code: string;
  name: string;
  pathway_code: PathwayCode;
  pathway_name: string;
  mapped_courses: string;
  levels: Record<number, string>;
}
export interface Course { course_no: number; course_code: string; title: string; is_elective: boolean; mapped_competencies: string }
export interface SurveyItem { item_code: string; item_type: "challenge" | "strategy"; statement: string }
export interface SusItem { item_no: number; statement: string; is_sus: boolean }
export interface ScaleLevel { level: number; meaning: string }

export interface Catalog {
  competencies: Competency[];
  courses: Course[];
  survey: SurveyItem[];
  sus: SusItem[];
  scale: ScaleLevel[];
  grades: string[];
}

export const PUP_GRADES = ["1.00", "1.25", "1.50", "1.75", "2.00", "2.25", "2.50", "2.75", "3.00"];

export async function getCatalog(): Promise<Catalog> {
  const [comps, levels, courses, survey, sus, scale] = await Promise.all([
    q<Omit<Competency, "levels">>(
      "SELECT competency_id, code, name, pathway_code, pathway_name, mapped_courses FROM careerpath.vw_competency_catalog ORDER BY display_order, seq",
    ),
    q<{ competency_id: number; level: number; description: string }>(
      "SELECT competency_id, level, description FROM careerpath.vw_level_descriptions ORDER BY competency_id, level",
    ),
    q<Course>("SELECT course_no, course_code, title, is_elective, mapped_competencies FROM careerpath.vw_course_map ORDER BY course_no"),
    q<SurveyItem>("SELECT item_code, item_type, statement FROM careerpath.vw_survey_items ORDER BY item_type, seq"),
    q<SusItem>("SELECT item_no, statement, is_sus FROM careerpath.vw_sus_items ORDER BY item_no"),
    q<ScaleLevel>("SELECT level, meaning FROM careerpath.vw_proficiency_scale ORDER BY level"),
  ]);
  const byComp: Record<number, Record<number, string>> = {};
  for (const l of levels) (byComp[l.competency_id] ??= {})[l.level] = l.description;
  return {
    competencies: comps.map((c) => ({ ...c, levels: byComp[c.competency_id] ?? {} })),
    courses,
    survey,
    sus,
    scale,
    grades: PUP_GRADES,
  };
}

export interface Progress {
  part1_done: boolean;
  part2_done: boolean;
  part3_done: boolean;
  part4_done: boolean;
  submitted: boolean;
  results_viewed: boolean;
  part5_done: boolean;
  assessment_id: number | null;
  is_straightline: boolean | null;
}

export interface Answers {
  status: string | null;
  gradMonth: number | null;
  gradYear: number | null;
  job: string | null;
  items: string[];
  otherChallenge: string;
  otherStrategy: string;
  ratings: Record<string, number>;
  grades: Record<string, string>;
  confirmed: boolean;
  sus: Record<string, number>;
  expertReview: boolean;
}

export async function getProgress(uuid: string): Promise<Progress | null> {
  return q1<Progress>(
    `SELECT part1_done, part2_done, part3_done, part4_done, submitted, results_viewed, part5_done, assessment_id, is_straightline
     FROM careerpath.vw_respondent_progress WHERE respondent_uuid = @p0`,
    [uuid],
  );
}

export async function getAnswers(uuid: string): Promise<Answers> {
  const [rec, checks, ratings, grades, sus] = await Promise.all([
    q1<{ respondent_status: string | null; grad_month: number | null; grad_year: number | null; current_job_pathway: string | null;
         other_challenge: string | null; other_strategy: string | null; grades_confirmed: boolean; consent_expert_review: boolean }>(
      `SELECT respondent_status, grad_month, grad_year, current_job_pathway, other_challenge, other_strategy, grades_confirmed,
              consent_expert_review FROM careerpath.vw_respondent_record WHERE respondent_uuid = @p0`,
      [uuid],
    ),
    q<{ item_code: string }>("SELECT item_code FROM careerpath.vw_my_survey_checks WHERE respondent_uuid = @p0", [uuid]),
    q<{ code: string; rating: number }>("SELECT code, rating FROM careerpath.vw_my_self_ratings WHERE respondent_uuid = @p0", [uuid]),
    q<{ course_no: number; grade_status: string; grade_text: string | null }>(
      "SELECT course_no, grade_status, grade_text FROM careerpath.vw_my_grades WHERE respondent_uuid = @p0",
      [uuid],
    ),
    q<{ item_no: number; response: number }>("SELECT item_no, response FROM careerpath.vw_my_sus_responses WHERE respondent_uuid = @p0", [uuid]),
  ]);
  return {
    status: rec?.respondent_status ?? null,
    gradMonth: rec?.grad_month ?? null,
    gradYear: rec?.grad_year ?? null,
    job: rec?.current_job_pathway ?? null,
    items: checks.map((c) => c.item_code),
    otherChallenge: rec?.other_challenge ?? "",
    otherStrategy: rec?.other_strategy ?? "",
    ratings: Object.fromEntries(ratings.map((r) => [r.code, r.rating])),
    grades: Object.fromEntries(grades.map((g) => [String(g.course_no), g.grade_status === "graded" ? (g.grade_text ?? "") : g.grade_status])),
    confirmed: Boolean(rec?.grades_confirmed),
    sus: Object.fromEntries(sus.map((s) => [String(s.item_no), s.response])),
    expertReview: Boolean(rec?.consent_expert_review),
  };
}

// ------------------------------------------------------------------ results
export interface RankingRow {
  pathway_id: number;
  code: PathwayCode;
  name: string;
  match_score: number;
  requirement_fit: number | null;
  readiness_rank: number;
}
export interface ScoreRow {
  competency_id: number;
  pathway_id: number;
  code: string;
  name: string;
  a_score: number;
  g_score: number | null;
  c_score: number;
  required_level: number;
  ahp_weight: number;
}
export interface GapRow {
  pathway_id: number;
  competency_id: number;
  code: string;
  name: string;
  c_score: number;
  required_level: number;
  deficit: number;
  weighted_gap: number;
  gap_rank: number;
  resources: { title: string; provider: string; url: string; resource_type: string }[];
}
export interface Result {
  assessment: { assessment_id: number; respondent_uuid: string; submitted_at: Date; results_viewed_at: Date | null; is_straightline: boolean;
                top_pathway_code: PathwayCode; top_pathway_name: string };
  ranking: RankingRow[];
  scores: ScoreRow[];
  gaps: GapRow[];
}

/** One respondent's results; null when the assessment does not belong to this respondent. */
export async function getResult(assessmentId: number, uuid: string): Promise<Result | null> {
  const assessment = await q1<Result["assessment"]>(
    `SELECT assessment_id, respondent_uuid, submitted_at, results_viewed_at, is_straightline, top_pathway_code, top_pathway_name
     FROM careerpath.vw_my_assessment WHERE assessment_id = @p0 AND respondent_uuid = @p1`,
    [assessmentId, uuid],
  );
  if (!assessment) return null;
  const [ranking, scores, gaps, resources] = await Promise.all([
    q<RankingRow>(
      "SELECT pathway_id, code, name, match_score, requirement_fit, readiness_rank FROM careerpath.vw_readiness_ranking WHERE assessment_id = @p0 ORDER BY readiness_rank, display_order",
      [assessmentId],
    ),
    q<ScoreRow>(
      "SELECT competency_id, pathway_id, code, name, a_score, g_score, c_score, required_level, ahp_weight FROM careerpath.vw_assessment_scores WHERE assessment_id = @p0 ORDER BY competency_id",
      [assessmentId],
    ),
    q<Omit<GapRow, "resources">>(
      "SELECT pathway_id, competency_id, code, name, c_score, required_level, deficit, weighted_gap, gap_rank FROM careerpath.vw_top_gaps WHERE assessment_id = @p0 ORDER BY pathway_id, gap_rank",
      [assessmentId],
    ),
    q<{ competency_id: number; pathway_id: number; title: string; provider: string; url: string; resource_type: string }>(
      "SELECT pathway_id, competency_id, title, provider, url, resource_type FROM careerpath.vw_gap_resources WHERE assessment_id = @p0 ORDER BY pathway_id, gap_rank, title",
      [assessmentId],
    ),
  ]);
  return {
    assessment,
    ranking: ranking.map((r) => ({ ...r, match_score: Number(r.match_score), requirement_fit: r.requirement_fit === null ? null : Number(r.requirement_fit) })),
    scores: scores.map((s) => ({ ...s, a_score: Number(s.a_score), g_score: s.g_score === null ? null : Number(s.g_score), c_score: Number(s.c_score), ahp_weight: Number(s.ahp_weight) })),
    gaps: gaps.map((g) => ({
      ...g,
      c_score: Number(g.c_score),
      deficit: Number(g.deficit),
      weighted_gap: Number(g.weighted_gap),
      resources: resources.filter((r) => r.competency_id === g.competency_id && r.pathway_id === g.pathway_id),
    })),
  };
}

/** Readiness label from the requirement fit score (shown with the ranking). */
export function readinessLabel(fit: number | null): string {
  if (fit === null) return "—";
  if (fit >= 90) return "Ready";
  if (fit >= 75) return "Nearly ready";
  if (fit >= 60) return "Developing";
  return "Early stage";
}

// --------------------------------------------------------------- AHP model
export interface ModelWeight {
  pathway_code: PathwayCode; code: string; name: string; f_score: number; n_listing: number; share: number;
  ahp_weight: number; dr_weight: number; ew_weight: number; l_post: number | null; l_fw: number | null; required_level: number; weight_rank: number;
}
export interface ModelStats { pathway_code: PathwayCode; n_postings: number; lambda_max: number; ci: number; ri: number; cr: number; is_consistent: boolean; below_minimum_postings: boolean }
export interface MatrixCell { pathway_code: PathwayCode; row_code: string; col_code: string; row_seq: number; col_seq: number; ratio: number; saaty_value: number; saaty_label: string }
export interface Model {
  model: { model_id: number; created_at: Date; uses_sample_data: boolean; locked_at: Date | null } | null;
  weights: ModelWeight[];
  stats: ModelStats[];
  matrix: MatrixCell[];
}

export async function getActiveModel(): Promise<Model> {
  const model = await q1<NonNullable<Model["model"]>>("SELECT model_id, created_at, uses_sample_data, locked_at FROM careerpath.vw_active_model");
  if (!model) return { model: null, weights: [], stats: [], matrix: [] };
  const [weights, stats, matrix] = await Promise.all([
    q<ModelWeight>(
      `SELECT pathway_code, code, name, f_score, n_listing, share, ahp_weight, dr_weight, ew_weight, l_post, l_fw, required_level, weight_rank
       FROM careerpath.vw_active_model_weights ORDER BY competency_id`,
    ),
    q<ModelStats>(
      "SELECT pathway_code, n_postings, lambda_max, ci, ri, cr, is_consistent, below_minimum_postings FROM careerpath.vw_model_consistency WHERE model_id = @p0 ORDER BY pathway_code",
      [model.model_id],
    ),
    q<MatrixCell>(
      "SELECT pathway_code, row_code, col_code, row_seq, col_seq, ratio, saaty_value, saaty_label FROM careerpath.vw_model_matrix WHERE model_id = @p0 ORDER BY pathway_code, row_seq, col_seq",
      [model.model_id],
    ),
  ]);
  const n = (v: unknown) => Number(v);
  return {
    model,
    weights: weights.map((w) => ({ ...w, share: n(w.share), ahp_weight: n(w.ahp_weight), dr_weight: n(w.dr_weight), ew_weight: n(w.ew_weight) })),
    stats: stats.map((s) => ({ ...s, lambda_max: n(s.lambda_max), ci: n(s.ci), ri: n(s.ri), cr: n(s.cr) })),
    matrix: matrix.map((c) => ({ ...c, ratio: n(c.ratio), saaty_value: n(c.saaty_value) })),
  };
}

export function colorOf(code: string) {
  return pathwayByCode[code as PathwayCode]?.color ?? "#1e3a5f";
}

export interface Summary {
  progress: Progress | null;
  row: { id: number; label: string; detail: string; topCode: PathwayCode; matchScore: number; requirementFit: number | null; date: Date } | null;
  ranking: RankingRow[];
}

/** Progress plus the headline of the submission (for the home page, dashboard and assessment page). */
export async function getSummary(uuid: string | undefined): Promise<Summary> {
  if (!uuid) return { progress: null, row: null, ranking: [] };
  const progress = await getProgress(uuid);
  if (!progress?.assessment_id) return { progress, row: null, ranking: [] };
  const [a, ranking] = await Promise.all([
    q1<{ submitted_at: Date }>("SELECT submitted_at FROM careerpath.vw_my_assessment WHERE assessment_id = @p0 AND respondent_uuid = @p1", [progress.assessment_id, uuid]),
    q<RankingRow>(
      "SELECT pathway_id, code, name, match_score, requirement_fit, readiness_rank FROM careerpath.vw_readiness_ranking WHERE assessment_id = @p0 ORDER BY readiness_rank, display_order",
      [progress.assessment_id],
    ),
  ]);
  const rows = ranking.map((r) => ({ ...r, match_score: Number(r.match_score), requirement_fit: r.requirement_fit === null ? null : Number(r.requirement_fit) }));
  const top = rows[0];
  return {
    progress,
    ranking: rows,
    row: top
      ? { id: progress.assessment_id, label: "Questionnaire A", detail: progress.part5_done ? "All parts completed" : "Part V not answered yet",
          topCode: top.code, matchScore: top.match_score, requirementFit: top.requirement_fit, date: a!.submitted_at }
      : null,
  };
}
