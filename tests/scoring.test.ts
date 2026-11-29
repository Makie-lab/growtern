/**
 * Scoring engine check (Chapter 3, Section 3.5, Phase 1 Step 6): the TypeScript engine
 * must match an independent implementation (tests/scoring-check/reference_scoring.py)
 * to three decimal places on at least 10 test profiles, including all-1 and all-5
 * ratings, missing grades and tied scores.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { scoreRespondent, isStraightLined, compositeScores, type CourseEntries, type Ratings } from "@/lib/study/scoring";
import type { StudyModel } from "@/data/study/model";
import { susScore } from "@/data/study/survey";

const dir = new URL("./scoring-check/", import.meta.url);
const read = <T>(name: string): T => JSON.parse(readFileSync(new URL(name, dir), "utf8")) as T;

interface Profile { id: string; note: string; ratings: Ratings; grades: Record<string, string> }
type Expected = Record<string, Record<string, {
  composites: Record<string, { A: number; G: number | null; C: number }>;
  pathways: { pathway: string; S: number; RF: number; rank: number; topGaps: string[] }[];
}>>;

const profiles = read<Profile[]>("profiles.json");
const expected = read<Expected>("expected.json");
const models: Record<string, StudyModel> = {
  test: read<StudyModel>("test-model.json"),
  provisional: JSON.parse(readFileSync(new URL("../src/data/study/model.provisional.json", import.meta.url), "utf8")),
};

const close = (a: number, b: number, label: string) =>
  assert.ok(Math.abs(a - b) < 0.0005, `${label}: engine ${a.toFixed(6)} vs reference ${b.toFixed(6)}`);

test("there are at least 10 test profiles, including the required cases", () => {
  assert.ok(profiles.length >= 10);
  const ids = profiles.map((p) => p.id);
  for (const id of ["T01", "T02", "T03", "T06"]) assert.ok(ids.includes(id));
});

for (const [modelName, model] of Object.entries(models)) {
  for (const p of profiles) {
    test(`${p.id} (${modelName} model): ${p.note}`, () => {
      const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
      const result = scoreRespondent(p.ratings, entries, model);
      const exp = expected[modelName][p.id];
      const comps = compositeScores(p.ratings, entries);
      for (const [code, e] of Object.entries(exp.composites)) {
        const got = comps[code as keyof typeof comps];
        close(got.C, e.C, `${p.id} ${code} C`);
        if (e.G === null) assert.equal(got.G, null, `${p.id} ${code} G should be empty`);
        else close(got.G!, e.G, `${p.id} ${code} G`);
      }
      for (const e of exp.pathways) {
        const got = result.pathways.find((x) => x.pathway === e.pathway)!;
        close(got.S, e.S, `${p.id} ${e.pathway} S`);
        close(got.RF, e.RF, `${p.id} ${e.pathway} RF`);
        assert.equal(got.rank, e.rank, `${p.id} ${e.pathway} rank`);
        assert.deepEqual(got.topGaps.map((g) => g.code), e.topGaps, `${p.id} ${e.pathway} top gaps`);
      }
    });
  }
}

test("all-5 ratings with all 1.00 grades reach the maximum S = 5 and RF = 100%", () => {
  const p = profiles.find((x) => x.id === "T02")!;
  const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
  const r = scoreRespondent(p.ratings, entries, models.test);
  for (const x of r.pathways) {
    close(x.S, 5, `${x.pathway} S`);
    close(x.RF, 100, `${x.pathway} RF`);
    assert.equal(x.topGaps.length, 0);
  }
});

test("a four-way tie shares rank 2.5 and keeps the paper order SD, TS, SA, DA", () => {
  const p = profiles.find((x) => x.id === "T03")!;
  const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
  const r = scoreRespondent(p.ratings, entries, models.provisional);
  assert.deepEqual(r.pathways.map((x) => x.pathway), ["SD", "TS", "SA", "DA"]);
  assert.deepEqual(r.pathways.map((x) => x.rank), [2.5, 2.5, 2.5, 2.5]);
  assert.deepEqual(r.recommended, ["SD", "TS", "SA", "DA"]);
});

test("a two-way tie for first recommends both pathways", () => {
  const p = profiles.find((x) => x.id === "T06")!;
  const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
  const r = scoreRespondent(p.ratings, entries, models.provisional);
  assert.deepEqual(r.recommended, ["SD", "TS"]);
  assert.equal(r.pathways[0].rank, 1.5);
});

test("Appendix F P03: equal-weight ranks are 1, 3, 2, 4 (SD, TS, SA, DA)", () => {
  const p = profiles.find((x) => x.id === "T04")!;
  const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
  const r = scoreRespondent(p.ratings, entries, models.test, { weightSet: "equal" });
  const rank = Object.fromEntries(r.pathways.map((x) => [x.pathway, x.rank]));
  assert.deepEqual([rank.SD, rank.TS, rank.SA, rank.DA], [1, 3, 2, 4]);
  close(r.pathways.find((x) => x.pathway === "SD")!.S, 3.652778, "P03 SD equal-weight S");
});

test("composite options: self-only, grades-first and a 30/70 grade weight", () => {
  const p = profiles.find((x) => x.id === "T04")!;
  const entries = Object.fromEntries(Object.entries(p.grades).map(([k, v]) => [Number(k), v])) as CourseEntries;
  assert.equal(compositeScores(p.ratings, entries, { mode: "selfOnly" }).SD1.C, 5);
  assert.equal(compositeScores(p.ratings, entries, { mode: "gradesFirst" }).SD1.C, 3.5);
  close(compositeScores(p.ratings, entries, { gradeWeight: 0.3 }).SD1.C, 0.7 * 5 + 0.3 * 3.5, "SD1 30% grade");
  close(compositeScores(p.ratings, entries, { gradeWeight: 0.7 }).SD1.C, 0.3 * 5 + 0.7 * 3.5, "SD1 70% grade");
  assert.equal(compositeScores(p.ratings, entries, { mode: "gradesFirst" }).SD4.C, 4, "no mapped course: A is used");
});

test("straight-lining flag", () => {
  assert.equal(isStraightLined(profiles.find((x) => x.id === "T09")!.ratings), true);
  assert.equal(isStraightLined(profiles.find((x) => x.id === "T04")!.ratings), false);
});

test("SUS formula and the Appendix D example (4,2,4,2,... gives 75)", () => {
  assert.equal(susScore([4, 2, 4, 2, 4, 2, 4, 2, 4, 2]), 75);
  assert.equal(susScore([5, 1, 5, 1, 5, 1, 5, 1, 5, 1]), 100);
  assert.equal(susScore([1, 5, 1, 5, 1, 5, 1, 5, 1, 5]), 0);
  assert.throws(() => susScore([1, 2, 3]));
});

test("missing Part IV entries are rejected", () => {
  const p = profiles[0];
  assert.throws(() => compositeScores(p.ratings, {} as CourseEntries));
});
