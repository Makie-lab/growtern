/**
 * npm run model:build -- --postings <folder> --levels <file> [options]
 *
 * Builds the study's weight model (src/data/study/model.json) from the coded job postings,
 * before any graduate data are collected (Chapter 3, Sections 3.6.1 to 3.6.5 and 3.6.7):
 *   F(i) = Σ codes (2 required, 1 preferred, 0 not listed) → pairwise matrix with Table 3.6
 *   → AHP weights (column-normalize, row-average) → λmax, CI, CR → required levels from
 *   L_post and L_fw → direct-rating and equal weights → bootstrap intervals (fixed seed).
 *
 * Inputs (templates in docs/templates/; keep the real files outside Git, for example in private/):
 *   --postings <folder>   SD.csv, TS.csv, SA.csv, DA.csv: one row per qualifying posting, a
 *                         column per competency with its code (0, 1 or 2) and an optional
 *                         <code>_level column with the level the posting states (1 to 5).
 *                         No employer names.
 *   --levels <file>       framework-levels.csv: code,Lfw for the 22 competencies.
 * Options:
 *   --kappa <file>        double-coded.csv (posting_id,competency,coder_a,coder_b) to report
 *                         Cohen's kappa for the inter-coder check (target ≥ 0.61).
 *   --out <file>          default src/data/study/model.json
 *   --version <name>      default postings-YYYY-MM-DD
 *   --seed <n>            bootstrap seed, default 20261129
 *   --resamples <n>       bootstrap resamples, default 1000
 *   --dry-run             print the model without writing it
 *   --placeholder         the postings are made up (docs/placeholder): write a placeholder model to
 *                         src/data/study/model.placeholder.json, used only in placeholder mode.
 *                         Postings whose posting_id starts with PLACEHOLDER need this switch, so made-up
 *                         postings can never become the study's model.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readCsvObjects } from "./lib/csv";
import { fail, parseArgs } from "./lib/env";
import {
  bootstrapWeights,
  CR_LIMIT,
  cohenKappa,
  directRatingWeights,
  equalWeights,
  linearWeightedKappa,
  listingShares,
  postingAhp,
  postingLevel,
  postingMedian,
  requiredLevel,
} from "@/lib/study/ahp";
import { pathways, isCompetencyCode } from "@/data/study/pathways";
import { validateModel, type ModelPathway, type StudyModel } from "@/data/study/model";

const { values, switches } = parseArgs(["postings", "levels", "kappa", "out", "version", "seed", "resamples"]);
if (!values.postings || !values.levels) fail("Give --postings <folder> and --levels <file>. See the comment at the top of scripts/model-build.ts.");

const seed = Number(values.seed ?? 20261129);
const resamples = Number(values.resamples ?? 1000);
if (!Number.isInteger(seed) || !Number.isInteger(resamples) || resamples < 100) fail("--seed must be a whole number and --resamples at least 100.");

// ── Framework levels L_fw ──
const lfw = new Map<string, number>();
for (const row of readCsvObjects(readFileSync(values.levels, "utf8"))) {
  const code = row.code;
  const level = Number(row.Lfw);
  if (!isCompetencyCode(code)) fail(`${values.levels}: unknown competency code "${code}"`);
  if (!Number.isInteger(level) || level < 1 || level > 5) fail(`${values.levels}: Lfw of ${code} must be a whole number from 1 to 5`);
  lfw.set(code, level);
}

const placeholder = switches.has("placeholder");
const today = new Date().toISOString().slice(0, 10);
const built: ModelPathway[] = [];
const report: string[] = [];

for (const p of pathways) {
  const file = path.join(values.postings, `${p.id}.csv`);
  if (!existsSync(file)) fail(`Missing ${file}`);
  const rows = readCsvObjects(readFileSync(file, "utf8"));
  const codes = p.competencies.map((c) => c.code);
  const ids = new Set<string>();
  const matrixRows: number[][] = [];
  const levels: number[][] = codes.map(() => []);

  rows.forEach((row, r) => {
    const where = `${file}, row ${r + 2}`;
    const id = row.posting_id;
    if (!id) fail(`${where}: posting_id is empty`);
    if (ids.has(id)) fail(`${where}: posting_id ${id} appears twice`);
    if (/^placeholder/i.test(id) && !placeholder) fail(`${where}: ${id} is a made-up posting. Add --placeholder; made-up postings cannot become the study's model.`);
    ids.add(id);
    matrixRows.push(
      codes.map((code, i) => {
        const raw = row[code];
        if (raw === undefined) fail(`${file}: column ${code} is missing`);
        if (!["0", "1", "2"].includes(raw)) fail(`${where}: ${code} must be 0, 1 or 2 (found "${raw}")`);
        const c = Number(raw) as 0 | 1 | 2;
        const stated = row[`${code}_level`] ?? "";
        if (stated !== "") {
          const level = Number(stated);
          if (!Number.isInteger(level) || level < 1 || level > 5) fail(`${where}: ${code}_level must be 1 to 5 or empty`);
          if (c === 0) fail(`${where}: ${code}_level is filled but ${code} is 0`);
        }
        if (c !== 0) levels[i].push(postingLevel(c, stated === "" ? null : Number(stated)));
        return c;
      }),
    );
  });

  const m = codes.length;
  const ahp = postingAhp(matrixRows, m);
  const shares = listingShares(matrixRows, m);
  const direct = directRatingWeights(shares);
  const equal = equalWeights(m);
  const boot = bootstrapWeights(matrixRows, m, resamples, seed);

  built.push({
    id: p.id,
    postings: matrixRows.length,
    matrix: ahp.matrix,
    lambdaMax: ahp.lambdaMax,
    ci: ahp.ci,
    cr: ahp.cr,
    sameTopShare: boot.sameTopShare,
    competencies: codes.map((code, i) => {
      const listings = matrixRows.filter((row) => row[i] > 0).length;
      const Lpost = postingMedian(levels[i]);
      const Lfw = lfw.get(code);
      if (Lfw === undefined) fail(`${values.levels}: no Lfw for ${code}`);
      return {
        code,
        weight: ahp.weights[i],
        directRatingWeight: direct[i],
        equalWeight: equal[i],
        requiredLevel: requiredLevel({ listings, Lpost, Lfw }),
        F: ahp.F[i],
        listings,
        Lpost,
        Lfw,
        weightInterval: boot.intervals[i],
      };
    }),
  });

  const rounded = ahp.weights.map((w) => Math.round(w * 1e6));
  const topTies = rounded.filter((w) => w === Math.max(...rounded)).length;
  report.push(
    `${p.id}: ${matrixRows.length} postings${matrixRows.length < 30 ? " (fewer than the 30 the paper asks for)" : ""}; CR = ${ahp.cr.toFixed(3)}${ahp.cr > CR_LIMIT ? " (above 0.10: kept and reported)" : ""}; top-weight stability ${(boot.sameTopShare * 100).toFixed(1)}%${topTies > 1 ? ` (the top weight is shared by ${topTies} competencies, so at most ${(100 / topTies).toFixed(1)}%)` : ""}`,
  );
  for (const c of built.at(-1)!.competencies) {
    report.push(
      `   ${c.code}  F=${String(c.F).padStart(3)}  listed ${String(c.listings).padStart(2)}  w=${(c.weight * 100).toFixed(1).padStart(5)}%  95% ${(c.weightInterval![0] * 100).toFixed(1)}–${(c.weightInterval![1] * 100).toFixed(1)}%  Lpost=${c.Lpost ?? "–"} Lfw=${c.Lfw} R=${c.requiredLevel}`,
    );
  }
}

const model: StudyModel = validateModel({
  version: values.version ?? `${placeholder ? "placeholder" : "postings"}-${today}`,
  kind: placeholder ? "placeholder" : "final",
  createdAt: new Date().toISOString(),
  description: `${placeholder ? "PLACEHOLDER model from made-up postings (docs/placeholder), for demonstration only. " : ""}Posting-based AHP model built on ${today} from ${built.map((b) => `${b.postings} ${b.id}`).join(", ")} postings. Bootstrap: ${resamples} resamples, seed ${seed}.`,
  bootstrap: { resamples, seed },
  pathways: built,
});

console.log(report.join("\n"));

if (values.kappa) {
  const pairs: [number, number][] = readCsvObjects(readFileSync(values.kappa, "utf8")).map((r, i) => {
    const a = Number(r.coder_a);
    const b = Number(r.coder_b);
    if (![0, 1, 2].includes(a) || ![0, 1, 2].includes(b)) fail(`${values.kappa}, row ${i + 2}: codes must be 0, 1 or 2`);
    return [a, b];
  });
  const { kappa, agreement } = cohenKappa(pairs);
  const weighted = linearWeightedKappa(pairs, [0, 1, 2]);
  console.log(
    `\nInter-coder check on ${pairs.length} codes: agreement ${(agreement * 100).toFixed(1)}%, Cohen's kappa ${kappa.toFixed(3)}${kappa < 0.61 ? " (below 0.61: recode before building the model)" : ""}, linear weighted kappa ${weighted.toFixed(3)}.`,
  );
}

if (switches.has("dry-run")) {
  console.log("\n--dry-run: model.json was not written.");
} else {
  const out = values.out ?? path.join("src", "data", "study", placeholder ? "model.placeholder.json" : "model.json");
  writeFileSync(out, `${JSON.stringify(model, null, 2)}\n`, "utf8");
  console.log(`\nWrote ${out} (version ${model.version}).`);
  console.log("Rebuild and restart the app (npm run build, then npm start) so it uses the new model,");
  console.log("then run npm run study:check. Do not change the model after the main collection starts.");
}
