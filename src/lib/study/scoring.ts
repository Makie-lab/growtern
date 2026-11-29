/**
 * Scoring engine (Chapter 3, Section 3.6.6; Appendix D, Part IV scoring rule).
 *
 * It reads the stored weights and required levels (the model) and computes, for one
 * respondent: the composite scores C_i,p, the match score S_p, the requirement fit
 * score RF_p, the deficits and weighted gaps, and the readiness ranking. It never
 * computes weights or consistency ratios (Section 3.1).
 *
 * Tie rule (proposed in Phase 2, B7; not yet in the paper): S_p values are compared
 * rounded to 6 decimals; tied pathways share the average rank; in the display, tied
 * pathways keep the paper order SD, TS, SA, DA. Gaps with equal weighted size are
 * ordered by weight, then by competency order.
 */
import { courses, convertGrade, isCourseEntry, type CourseEntry } from "@/data/study/courses";
import { pathways, type CompetencyCode, type PathwayId } from "@/data/study/pathways";
import type { ModelCompetency, StudyModel } from "@/data/study/model";

export type Ratings = Record<CompetencyCode, number>;
/** Part IV answers keyed by course number (1 to 17). */
export type CourseEntries = Record<number, CourseEntry>;

export type WeightSet = "ahp" | "directRating" | "equal";

export interface CompositeOptions {
  /**
   * How C_i,p is formed. "composite" = (A_i + G_i)/2 as in the paper; "selfOnly" = A_i;
   * "gradesFirst" = G_i when a passed mapped course exists, else A_i (Section 3.6.7 input baselines).
   */
  mode?: "composite" | "selfOnly" | "gradesFirst";
  /** Weight of the grade score in the composite (0.5 in the paper; 0.3 and 0.7 for the check in 3.6.6). */
  gradeWeight?: number;
}

export interface CompositeScore {
  code: CompetencyCode;
  /** Self-rating A_i (1 to 5). */
  A: number;
  /** Grade score G_i, or null when no mapped course has a final grade. */
  G: number | null;
  /** Composite score C_i,p. */
  C: number;
  /** Course numbers whose grades formed G_i. */
  gradeCourses: number[];
}

export interface CompetencyResult extends CompositeScore {
  weight: number;
  required: number;
  deficit: number;
  weightedGap: number;
  meetsRequired: boolean;
}

export interface PathwayResult {
  pathway: PathwayId;
  /** Match score S_p (0 to 5). */
  S: number;
  /** Requirement fit score RF_p (0 to 100). */
  RF: number;
  /** Rank 1 (best) to 4; tied pathways share the average rank. */
  rank: number;
  tied: boolean;
  competencies: CompetencyResult[];
  /** The three largest weighted gaps with a deficit above 0. */
  topGaps: CompetencyResult[];
}

export interface RespondentResult {
  modelVersion: string;
  modelKind: StudyModel["kind"];
  weightSet: WeightSet;
  /** Pathways in display order: highest S_p first, ties in paper order. */
  pathways: PathwayResult[];
  /** Pathways sharing rank 1. */
  recommended: PathwayId[];
}

const PATHWAY_ORDER: PathwayId[] = pathways.map((p) => p.id);
const TIE_DECIMALS = 6;

const roundTo = (x: number, d: number) => Math.round(x * 10 ** d) / 10 ** d;

/** Composite scores for all 22 competencies. */
export function compositeScores(
  ratings: Ratings,
  entries: CourseEntries,
  options: CompositeOptions = {},
): Record<CompetencyCode, CompositeScore> {
  const mode = options.mode ?? "composite";
  const gradeWeight = options.gradeWeight ?? 0.5;
  const out = {} as Record<CompetencyCode, CompositeScore>;
  for (const p of pathways) {
    for (const c of p.competencies) {
      const A = ratings[c.code];
      if (!Number.isInteger(A) || A < 1 || A > 5) throw new Error(`Self-rating for ${c.code} must be 1 to 5`);
      const graded = courses.filter((k) => k.competencies.includes(c.code)).filter((k) => {
        const e = entries[k.no];
        if (!isCourseEntry(e)) throw new Error(`Part IV entry for course ${k.no} is missing`);
        return e !== "not_yet" && e !== "not_passed";
      });
      const G = graded.length
        ? graded.reduce((s, k) => s + convertGrade(entries[k.no] as Exclude<CourseEntry, "not_yet" | "not_passed">), 0) / graded.length
        : null;
      let C: number;
      if (mode === "selfOnly" || G === null) C = A;
      else if (mode === "gradesFirst") C = G;
      else C = (1 - gradeWeight) * A + gradeWeight * G;
      out[c.code] = { code: c.code, A, G, C, gradeCourses: graded.map((k) => k.no) };
    }
  }
  return out;
}

function weightOf(mc: ModelCompetency, set: WeightSet): number {
  return set === "ahp" ? mc.weight : set === "directRating" ? mc.directRatingWeight : mc.equalWeight;
}

/** Average ranks (1 = highest) of a list of scores compared at TIE_DECIMALS decimals. */
export function averageRanks(scores: number[]): number[] {
  const keyed = scores.map((s) => roundTo(s, TIE_DECIMALS));
  return keyed.map((s) => {
    const higher = keyed.filter((x) => x > s).length;
    const equal = keyed.filter((x) => x === s).length;
    return higher + (equal + 1) / 2;
  });
}

function compareGaps(a: CompetencyResult, b: CompetencyResult, order: CompetencyCode[]) {
  const dg = roundTo(b.weightedGap, TIE_DECIMALS) - roundTo(a.weightedGap, TIE_DECIMALS);
  if (dg !== 0) return dg;
  const dw = roundTo(b.weight, TIE_DECIMALS) - roundTo(a.weight, TIE_DECIMALS);
  if (dw !== 0) return dw;
  return order.indexOf(a.code) - order.indexOf(b.code);
}

/** Scores and readiness ranking of one respondent (Section 3.6.6). */
export function scoreRespondent(
  ratings: Ratings,
  entries: CourseEntries,
  model: StudyModel,
  options: CompositeOptions & { weightSet?: WeightSet } = {},
): RespondentResult {
  const weightSet = options.weightSet ?? "ahp";
  const composites = compositeScores(ratings, entries, options);

  const unranked = PATHWAY_ORDER.map((id) => {
    const mp = model.pathways.find((p) => p.id === id);
    if (!mp) throw new Error(`Model has no pathway ${id}`);
    const competencies: CompetencyResult[] = mp.competencies.map((mc) => {
      const comp = composites[mc.code];
      const weight = weightOf(mc, weightSet);
      const deficit = Math.max(0, mc.requiredLevel - comp.C);
      return {
        ...comp,
        weight,
        required: mc.requiredLevel,
        deficit,
        weightedGap: weight * deficit,
        meetsRequired: comp.C >= mc.requiredLevel,
      };
    });
    const S = competencies.reduce((s, c) => s + c.weight * c.C, 0);
    const RF = 100 * competencies.reduce((s, c) => s + c.weight * Math.min(c.C / c.required, 1), 0);
    const order = competencies.map((c) => c.code);
    const topGaps = competencies
      .filter((c) => roundTo(c.deficit, TIE_DECIMALS) > 0)
      .sort((a, b) => compareGaps(a, b, order))
      .slice(0, 3);
    return { pathway: id, S, RF, competencies, topGaps };
  });

  const ranks = averageRanks(unranked.map((p) => p.S));
  const ranked: PathwayResult[] = unranked.map((p, i) => ({
    ...p,
    rank: ranks[i],
    tied: ranks.filter((r) => r === ranks[i]).length > 1,
  }));
  // Display order: best first; Array.prototype.sort is stable, so ties keep the paper order.
  const display = [...ranked].sort((a, b) => a.rank - b.rank);
  const bestRank = display[0].rank;
  return {
    modelVersion: model.version,
    modelKind: model.kind,
    weightSet,
    pathways: display,
    recommended: display.filter((p) => p.rank === bestRank).map((p) => p.pathway),
  };
}

/** True when the 22 self-ratings are all the same (flagged and kept; Section 3.6.12). */
export function isStraightLined(ratings: Ratings): boolean {
  const values = Object.values(ratings);
  return values.length > 0 && values.every((v) => v === values[0]);
}
