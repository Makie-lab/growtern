/**
 * Posting-based AHP and the baseline weightings (Chapter 3, Sections 3.6.1 to 3.6.5 and 3.6.7).
 *
 * These functions are used by the researchers' model script (`npm run model:build`)
 * before data collection. The scoring engine never calls them: it only reads the
 * stored weights and required levels (Section 3.1).
 */

/** Saaty's Random Index (RI = 1.12 for n = 5 and 1.24 for n = 6; Section 3.6.4). */
export const RANDOM_INDEX: Record<number, number> = {
  1: 0, 2: 0, 3: 0.58, 4: 0.9, 5: 1.12, 6: 1.24, 7: 1.32, 8: 1.41, 9: 1.45, 10: 1.49,
};

/** A matrix passes the consistency check when CR ≤ 0.10 (Section 3.6.4). */
export const CR_LIMIT = 0.1;

/** Table 3.6: lower bound of each ratio band (ratio rounded to two decimals) and its Saaty value. */
export const SAATY_BANDS: { from: number; value: number }[] = [
  { from: 8.5, value: 9 },
  { from: 6.5, value: 8 },
  { from: 5.0, value: 7 },
  { from: 4.0, value: 6 },
  { from: 3.0, value: 5 },
  { from: 2.25, value: 4 },
  { from: 1.75, value: 3 },
  { from: 1.25, value: 2 },
  { from: 1.0, value: 1 },
];

/** Round half up (for the positive values used here) to a number of decimals, without float drift. */
export function roundHalfUp(value: number, decimals = 0): number {
  const factor = 10 ** decimals;
  const scaled = Math.round(value * factor * 1e6) / 1e6; // remove binary noise such as 1.2499999999
  return Math.floor(scaled + 0.5) / factor;
}

/**
 * (F(i) + 1) / (F(j) + 1) rounded half up to two decimals, computed exactly with
 * integers: floor(100·a/b + 1/2) = floor((200a + b) / 2b).
 */
export function frequencyRatio(Fi: number, Fj: number): number {
  const a = Fi + 1;
  const b = Fj + 1;
  return Math.floor((200 * a + b) / (2 * b)) / 100;
}

/** Table 3.6: Saaty value of a ratio of at least 1.00. */
export function saatyValue(ratio: number): number {
  if (ratio < 1) throw new Error("saatyValue expects a ratio of at least 1.00");
  for (const band of SAATY_BANDS) if (ratio >= band.from) return band.value;
  return 1;
}

/**
 * Matrix entry a_ij (Section 3.6.2): the Saaty value of r_ij when r_ij ≥ 1;
 * otherwise 1/s, where s is the Saaty value of the inverse ratio computed
 * directly from the two scores.
 */
export function pairwiseEntry(Fi: number, Fj: number): number {
  if (Fi + 1 >= Fj + 1) return saatyValue(frequencyRatio(Fi, Fj));
  return 1 / saatyValue(frequencyRatio(Fj, Fi));
}

/** Full reciprocal pairwise matrix from the posting frequency scores. */
export function buildPairwiseMatrix(F: number[]): number[][] {
  return F.map((Fi, i) => F.map((Fj, j) => (i === j ? 1 : pairwiseEntry(Fi, Fj))));
}

/** w_i = (1/n) Σ_j [a_ij / Σ_k a_kj]: normalize the columns, average the rows (Section 3.6.3). */
export function ahpWeights(A: number[][]): number[] {
  const n = A.length;
  const colSums = A[0].map((_, j) => A.reduce((s, row) => s + row[j], 0));
  return A.map((row) => row.reduce((s, a, j) => s + a / colSums[j], 0) / n);
}

export interface Consistency {
  lambdaMax: number;
  ci: number;
  ri: number;
  cr: number;
  passes: boolean;
}

/** λmax = (1/n) Σ_i (A·w)_i / w_i; CI = (λmax − n)/(n − 1); CR = CI/RI (Section 3.6.4). */
export function consistency(A: number[][], w: number[]): Consistency {
  const n = A.length;
  const Aw = A.map((row) => row.reduce((s, a, j) => s + a * w[j], 0));
  const lambdaMax = Aw.reduce((s, v, i) => s + v / w[i], 0) / n;
  const ci = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const ri = RANDOM_INDEX[n] ?? 1.49;
  const cr = ri === 0 ? 0 : ci / ri;
  return { lambdaMax, ci, ri, cr, passes: cr <= CR_LIMIT + 1e-12 };
}

/** F(i) = Σ_j c_ij, where each posting is coded 2 (required), 1 (preferred) or 0 (not listed) (Section 3.6.1). */
export function frequencyScores(codes: number[][], m: number): number[] {
  const F = Array<number>(m).fill(0);
  for (const posting of codes) posting.forEach((c, i) => (F[i] += c));
  return F;
}

/** Share of postings that list each competency (code 1 or 2). */
export function listingShares(codes: number[][], m: number): number[] {
  const n = codes.length;
  const listed = Array<number>(m).fill(0);
  for (const posting of codes) posting.forEach((c, i) => (listed[i] += c > 0 ? 1 : 0));
  return listed.map((x) => (n === 0 ? 0 : x / n));
}

/** Direct-rating weights: r_i = 1 + 4·s_i, then normalized (Section 3.6.7). */
export function directRatingWeights(shares: number[]): number[] {
  const r = shares.map((s) => 1 + 4 * s);
  const total = r.reduce((a, b) => a + b, 0);
  return r.map((x) => x / total);
}

/** Equal weights: 1/m (Section 3.6.7). */
export function equalWeights(m: number): number[] {
  return Array<number>(m).fill(1 / m);
}

/** AHP weights straight from the posting codes. */
export function postingAhp(codes: number[][], m: number) {
  const F = frequencyScores(codes, m);
  const matrix = buildPairwiseMatrix(F);
  const weights = ahpWeights(matrix);
  return { F, matrix, weights, ...consistency(matrix, weights) };
}

// ───────────────────────────── Required levels (Section 3.6.5) ─────────────────────────────

/** Level coded for one posting that lists the competency: the stated level, else 3 if required and 2 if preferred. */
export function postingLevel(code: 1 | 2, statedLevel: number | null): number {
  if (statedLevel !== null) return statedLevel;
  return code === 2 ? 3 : 2;
}

/** L_post: median of the posting levels, rounded half up to a whole number. */
export function postingMedian(levels: number[]): number | null {
  if (levels.length === 0) return null;
  const s = [...levels].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const median = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  return roundHalfUp(median, 0);
}

/**
 * R_i,p: L_post when at least 5 postings list the competency and |L_post − L_fw| ≤ 1;
 * the average of L_post and L_fw (rounded half up) when they differ by more; L_fw when
 * fewer than 5 postings list it. Kept between 2 and 4 (entry-level bounds).
 */
export function requiredLevel(input: { listings: number; Lpost: number | null; Lfw: number }): number {
  const { listings, Lpost, Lfw } = input;
  let R: number;
  if (listings >= 5 && Lpost !== null) {
    R = Math.abs(Lpost - Lfw) <= 1 ? Lpost : roundHalfUp((Lpost + Lfw) / 2, 0);
  } else {
    R = Lfw;
  }
  return Math.min(4, Math.max(2, R));
}

// ───────────────────────────── Inter-coder agreement (Section 3.5) ─────────────────────────────

/** Cohen's kappa for two coders over the same items (categories are compared as given). */
export function cohenKappa(pairs: [number, number][]): { kappa: number; agreement: number } {
  const n = pairs.length;
  if (n === 0) return { kappa: NaN, agreement: NaN };
  const cats = [...new Set(pairs.flat())];
  const po = pairs.filter(([a, b]) => a === b).length / n;
  const pe = cats.reduce((s, k) => {
    const pa = pairs.filter(([a]) => a === k).length / n;
    const pb = pairs.filter(([, b]) => b === k).length / n;
    return s + pa * pb;
  }, 0);
  return { kappa: pe === 1 ? 1 : (po - pe) / (1 - pe), agreement: po };
}

/** Linearly weighted kappa for ordered categories (for example the codes 0, 1, 2). */
export function linearWeightedKappa(pairs: [number, number][], categories: number[]): number {
  const n = pairs.length;
  const k = categories.length;
  if (n === 0 || k < 2) return NaN;
  const idx = new Map(categories.map((c, i) => [c, i]));
  const obs = Array.from({ length: k }, () => Array<number>(k).fill(0));
  for (const [a, b] of pairs) obs[idx.get(a)!][idx.get(b)!] += 1 / n;
  const rowM = obs.map((r) => r.reduce((s, v) => s + v, 0));
  const colM = obs[0].map((_, j) => obs.reduce((s, r) => s + r[j], 0));
  let po = 0;
  let pe = 0;
  for (let i = 0; i < k; i++) {
    for (let j = 0; j < k; j++) {
      const w = 1 - Math.abs(i - j) / (k - 1);
      po += w * obs[i][j];
      pe += w * rowM[i] * colM[j];
    }
  }
  return pe === 1 ? 1 : (po - pe) / (1 - pe);
}

// ───────────────────────────── Weight stability (Section 3.6.4) ─────────────────────────────

/** Small seeded PRNG (mulberry32) so a bootstrap can be repeated from its recorded seed. */
export function seededRandom(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * p;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export interface BootstrapResult {
  resamples: number;
  seed: number;
  /** 2.5th and 97.5th percentiles of each weight. */
  intervals: [number, number][];
  /**
   * Share of resamples that keep the same top-weighted competency as all postings together.
   * Tie rule (the paper has none; same as the top-1 credit proposed in Phase 2, B7): weights
   * are compared at 6 decimals; when s competencies share the top weight with all postings and
   * t share it in a resample, the resample earns (competencies in both groups) / (s × t), the
   * chance that the two tops agree if each tie were broken at random.
   */
  sameTopShare: number;
  /** Weights of every resample (kept for the profile-level stability check). */
  samples: number[][];
}

/** Resample the postings with replacement and recompute the AHP weights with the same fixed rules. */
export function bootstrapWeights(codes: number[][], m: number, resamples = 1000, seed = 20261129): BootstrapResult {
  const rand = seededRandom(seed);
  const n = codes.length;
  const topSet = (w: number[]) => {
    const r = w.map((x) => Math.round(x * 1e6));
    const max = Math.max(...r);
    return r.flatMap((x, i) => (x === max ? [i] : []));
  };
  const top = new Set(topSet(postingAhp(codes, m).weights));
  const samples: number[][] = [];
  let sameTop = 0;
  for (let b = 0; b < resamples; b++) {
    const draw = Array.from({ length: n }, () => codes[Math.floor(rand() * n)]);
    const w = postingAhp(draw, m).weights;
    samples.push(w);
    const t = topSet(w);
    sameTop += t.filter((i) => top.has(i)).length / (top.size * t.length);
  }
  const intervals = Array.from({ length: m }, (_, i) => {
    const sorted = samples.map((w) => w[i]).sort((a, b) => a - b);
    return [percentile(sorted, 0.025), percentile(sorted, 0.975)] as [number, number];
  });
  return { resamples, seed, intervals, sameTopShare: resamples ? sameTop / resamples : NaN, samples };
}
