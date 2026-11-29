/** Posting-based AHP, baselines and required levels (Chapter 3, Sections 3.6.1 to 3.6.5 and 3.6.7). */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ahpWeights,
  bootstrapWeights,
  buildPairwiseMatrix,
  cohenKappa,
  consistency,
  directRatingWeights,
  equalWeights,
  frequencyRatio,
  frequencyScores,
  linearWeightedKappa,
  listingShares,
  pairwiseEntry,
  postingAhp,
  postingLevel,
  postingMedian,
  requiredLevel,
  saatyValue,
} from "@/lib/study/ahp";

const near = (a: number, b: number, tol = 0.0005) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);

test("frequency ratio is (F(i)+1)/(F(j)+1) rounded half up to two decimals", () => {
  assert.equal(frequencyRatio(9, 8), 1.11); // 10/9 = 1.111…
  assert.equal(frequencyRatio(4, 3), 1.25); // exactly 1.25
  assert.equal(frequencyRatio(6, 3), 1.75); // exactly 1.75
  assert.equal(frequencyRatio(8, 3), 2.25); // exactly 2.25
  assert.equal(frequencyRatio(2, 0), 3); // 3/1
  assert.equal(frequencyRatio(60, 0), 61);
  assert.equal(frequencyRatio(1, 5), 0.33); // 2/6
});

test("Table 3.6 bands", () => {
  const cases: [number, number][] = [
    [1, 1], [1.24, 1], [1.25, 2], [1.74, 2], [1.75, 3], [2.24, 3], [2.25, 4], [2.99, 4],
    [3, 5], [3.99, 5], [4, 6], [4.99, 6], [5, 7], [6.49, 7], [6.5, 8], [8.49, 8], [8.5, 9], [61, 9],
  ];
  for (const [r, v] of cases) assert.equal(saatyValue(r), v, `ratio ${r}`);
});

test("matrix entries are reciprocal and the diagonal is 1", () => {
  assert.equal(pairwiseEntry(9, 4), 3); // 10/5 = 2.00 -> 3
  assert.equal(pairwiseEntry(4, 9), 1 / 3); // inverse computed from the scores
  assert.equal(pairwiseEntry(0, 0), 1);
  const A = buildPairwiseMatrix([60, 40, 30, 20, 10, 5]);
  for (let i = 0; i < 6; i++) {
    assert.equal(A[i][i], 1);
    for (let j = 0; j < 6; j++) near(A[i][j] * A[j][i], 1, 1e-12);
  }
});

test("worked example F = 60, 40, 30, 20, 10, 5 (independently computed: CR 0.029)", () => {
  const A = buildPairwiseMatrix([60, 40, 30, 20, 10, 5]);
  const w = ahpWeights(A);
  near(w.reduce((a, b) => a + b, 0), 1, 1e-12);
  [0.39, 0.253, 0.168, 0.109, 0.053, 0.027].forEach((x, i) => near(w[i], x));
  const c = consistency(A, w);
  near(c.cr, 0.029);
  assert.equal(c.ri, 1.24);
  assert.equal(c.passes, true);
});

test("an all-ones matrix gives equal weights and CR 0", () => {
  const A = buildPairwiseMatrix([10, 10, 10, 10, 10]);
  const w = ahpWeights(A);
  w.forEach((x) => near(x, 0.2, 1e-12));
  const c = consistency(A, w);
  near(c.cr, 0, 1e-12);
  assert.equal(c.ri, 1.12);
});

test("F(i), listing shares, direct-rating and equal weights", () => {
  const codes = [
    [2, 1, 0],
    [2, 0, 0],
    [1, 2, 0],
    [0, 0, 1],
  ];
  assert.deepEqual(frequencyScores(codes, 3), [5, 3, 1]);
  assert.deepEqual(listingShares(codes, 3), [0.75, 0.5, 0.25]);
  const dr = directRatingWeights([0.75, 0.5, 0.25]); // ratings 4, 3, 2 -> 4/9, 3/9, 2/9
  near(dr[0], 4 / 9, 1e-12);
  near(dr[1], 3 / 9, 1e-12);
  near(dr[2], 2 / 9, 1e-12);
  assert.deepEqual(equalWeights(4), [0.25, 0.25, 0.25, 0.25]);
  const ahp = postingAhp(codes, 3);
  assert.deepEqual(ahp.F, [5, 3, 1]);
});

test("posting levels, medians and required levels (Section 3.6.5)", () => {
  assert.equal(postingLevel(2, null), 3);
  assert.equal(postingLevel(1, null), 2);
  assert.equal(postingLevel(1, 4), 4);
  assert.equal(postingMedian([2, 3, 3, 4]), 3);
  assert.equal(postingMedian([2, 3]), 3); // 2.5 rounded half up
  assert.equal(postingMedian([]), null);
  assert.equal(requiredLevel({ listings: 10, Lpost: 3, Lfw: 3 }), 3);
  assert.equal(requiredLevel({ listings: 10, Lpost: 4, Lfw: 3 }), 4); // differ by 1: L_post
  assert.equal(requiredLevel({ listings: 10, Lpost: 2, Lfw: 4 }), 3); // differ by 2: average
  assert.equal(requiredLevel({ listings: 10, Lpost: 5, Lfw: 2 }), 4); // average 3.5 -> 4
  assert.equal(requiredLevel({ listings: 4, Lpost: 2, Lfw: 3 }), 3); // fewer than 5 postings: L_fw
  assert.equal(requiredLevel({ listings: 10, Lpost: 5, Lfw: 5 }), 4); // upper bound
  assert.equal(requiredLevel({ listings: 0, Lpost: null, Lfw: 1 }), 2); // lower bound
});

test("Cohen's kappa and linearly weighted kappa", () => {
  const perfect: [number, number][] = [[0, 0], [1, 1], [2, 2], [2, 2]];
  assert.equal(cohenKappa(perfect).kappa, 1);
  const pairs: [number, number][] = [[0, 0], [0, 1], [1, 1], [2, 2], [2, 1], [0, 0]];
  const k = cohenKappa(pairs);
  near(k.agreement, 4 / 6, 1e-12);
  assert.ok(k.kappa > 0 && k.kappa < 1);
  const lw = linearWeightedKappa(pairs, [0, 1, 2]);
  assert.ok(lw >= k.kappa);
});

test("bootstrap stability gives tied tops the credit (in both groups) / (s × t)", () => {
  // Every posting lists every competency the same way: all 5 weights tie everywhere, 5 / (5 × 5).
  const tied = Array.from({ length: 30 }, () => [2, 2, 2, 2, 2]);
  assert.ok(Math.abs(bootstrapWeights(tied, 5, 100, 1).sameTopShare - 0.2) < 1e-12);
  // A clear leader stays on top in every resample.
  const leader = Array.from({ length: 30 }, () => [2, 0, 0, 0, 0]);
  assert.equal(bootstrapWeights(leader, 5, 100, 1).sameTopShare, 1);
  // Credit is a share between 0 and 1 and does not depend on the order of the competencies.
  const mixed = Array.from({ length: 30 }, (_, i) => [2, i % 2 ? 2 : 1, i % 3 ? 0 : 2, 1, 0]);
  const reordered = mixed.map((r) => [r[4], r[3], r[2], r[1], r[0]]);
  const a = bootstrapWeights(mixed, 5, 300, 9).sameTopShare;
  assert.ok(a >= 0 && a <= 1);
  assert.equal(a, bootstrapWeights(reordered, 5, 300, 9).sameTopShare);
});

test("bootstrap is repeatable from its seed", () => {
  const codes = Array.from({ length: 30 }, (_, i) => [2, i % 2 ? 1 : 2, i % 3 ? 0 : 2, i % 5 ? 1 : 0, 0]);
  const a = bootstrapWeights(codes, 5, 200, 42);
  const b = bootstrapWeights(codes, 5, 200, 42);
  assert.deepEqual(a.intervals, b.intervals);
  assert.equal(a.sameTopShare, b.sameTopShare);
  a.intervals.forEach(([lo, hi]) => assert.ok(lo <= hi));
});
