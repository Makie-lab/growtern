/**
 * npm run postings:screen -- --candidates <file or folder> [options]
 *
 * Screens a candidate list of job postings against the inclusion rules of Chapter 3,
 * Section 3.5 (Phase 1, Step 1) and Table 3.5, before the postings are coded. It reads the
 * tabs of the candidate spreadsheet saved as CSV (one file per tab, or a folder of them) with
 * the columns candidate_id, job_title, employer (internal only), location, posted_date,
 * experience text / evidence, notes, saved text file and verified, plus pathway when the
 * tab mixes pathways (the "To check by hand" tab). The pathway is otherwise taken from the
 * candidate_id prefix (SD-, TS-, SA-, DA-).
 *
 * Every row gets a status: keep, check (the reason says what to read on the page), repeat
 * (rule 4) or drop (rules 2 and 3). The tool never codes a posting and its output never
 * enters the model; the researchers confirm each posting on its saved page (rule 6).
 *
 * The candidate lists hold employer names, so the output must go to a folder Git ignores
 * (private/ or exports/).
 *
 * Options:
 *   --out <folder>              default private/screening
 *   --as-of <YYYY-MM-DD>        default today; postings older than 3 months before it may have closed
 *   --max-minimum-years <n>     rule 2 reading: the minimum experience asked must be at most n (default 2)
 *   --numbered-levels           count "I", "1", "L1", "Level I" in a title as entry-level words (rule 2c)
 *   --keep-pooling              mark "for pooling" postings as check instead of drop
 *   --worksheets                also write to-code/SD.csv … DA.csv: the keep and check rows as
 *                               posting_id rows with empty codes, in the docs/templates format
 *   --force                     overwrite existing worksheets
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readCsvObjects, toCsv } from "./lib/csv";
import { fail, parseArgs } from "./lib/env";
import { pathways, type PathwayId } from "@/data/study/pathways";
import { DEFAULT_SCREEN_OPTIONS, screenCandidates, summarize, type CandidateRow, type ScreenOptions } from "@/lib/study/screening";

const { values, switches } = parseArgs(["candidates", "out", "as-of", "max-minimum-years"]);
if (!values.candidates) fail("Give --candidates <file or folder>. See the comment at the top of scripts/postings-screen.ts.");

const root = process.cwd();
const out = path.resolve(values.out ?? path.join("private", "screening"));
const rel = path.relative(root, out);
if (!rel.startsWith("..") && !path.isAbsolute(rel) && !/^(private|exports)([\\/]|$)/.test(rel)) {
  fail(`--out ${values.out} is inside the repository but not in private/ or exports/. The output holds employer names and must not be committed.`);
}

const asOf = values["as-of"] ?? new Date().toISOString().slice(0, 10);
if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf)) fail("--as-of must be YYYY-MM-DD");
const maxMin = Number(values["max-minimum-years"] ?? DEFAULT_SCREEN_OPTIONS.maxMinimumYears);
if (!Number.isFinite(maxMin) || maxMin < 0) fail("--max-minimum-years must be a number of years");

const options: ScreenOptions = {
  ...DEFAULT_SCREEN_OPTIONS,
  asOf,
  maxMinimumYears: maxMin,
  numberedLevelsAreEntry: switches.has("numbered-levels"),
  dropPooling: !switches.has("keep-pooling"),
};

const NAMES: Record<string, PathwayId> = {
  "software development": "SD",
  "technical support": "TS",
  "systems analysis": "SA",
  data: "DA",
  sd: "SD",
  ts: "TS",
  sa: "SA",
  da: "DA",
};

const files = statSync(values.candidates).isDirectory()
  ? readdirSync(values.candidates)
      .filter((f) => f.toLowerCase().endsWith(".csv"))
      .map((f) => path.join(values.candidates, f))
  : [values.candidates];

const rows: CandidateRow[] = [];
const extra = new Map<string, { url: string; employer: string; title: string }>();
for (const file of files) {
  const objects = readCsvObjects(readFileSync(file, "utf8"));
  if (!objects.length || !("candidate_id" in objects[0])) {
    console.log(`Skipped ${file}: no candidate_id column (not a candidate tab).`);
    continue;
  }
  for (const [i, o] of objects.entries()) {
    const id = o.candidate_id;
    if (!id) continue;
    const named = NAMES[(o.pathway ?? "").toLowerCase()];
    const prefix = NAMES[id.slice(0, 2).toLowerCase()];
    const pathway = named ?? prefix;
    if (!pathway) fail(`${file}, row ${i + 2}: cannot tell the pathway of ${id} (no pathway column and no SD/TS/SA/DA prefix).`);
    if (rows.some((r) => r.id === id)) fail(`${file}, row ${i + 2}: candidate_id ${id} appears twice.`);
    rows.push({
      id,
      pathway,
      title: o.job_title ?? "",
      employer: o["employer (internal only)"] ?? o.employer ?? "",
      location: o.location ?? "",
      postedDate: o.posted_date ?? "",
      experience: `${o["experience text / evidence"] ?? ""} ${o.entry_level_reason ?? ""}`.trim(),
      notes: o.notes ?? "",
      savedFile: o["saved text file"] ?? "",
      verified: o.verified ?? "",
    });
    extra.set(id, { url: o.url ?? "", employer: o["employer (internal only)"] ?? "", title: o.job_title ?? "" });
  }
}
if (!rows.length) fail("No candidate rows found.");

const results = screenCandidates(rows, options);
mkdirSync(out, { recursive: true });
writeFileSync(
  path.join(out, "screening.csv"),
  toCsv(
    ["candidate_id", "pathway", "status", "repeat_of", "minimum_years", "needs_saving", "reasons", "job_title", "employer (internal only)", "url"],
    results.map((r) => [
      r.id,
      r.pathway,
      r.status,
      r.repeatOf ?? "",
      r.minimumYears ?? "",
      r.needsSaving ? "yes" : "no",
      r.reasons.join(" "),
      extra.get(r.id)?.title,
      extra.get(r.id)?.employer,
      extra.get(r.id)?.url,
    ]),
  ),
  "utf8",
);

console.log(`Screening as of ${asOf} (Section 3.5, Table 3.5). Readings used:`);
console.log(`  rule 2: minimum experience asked ≤ ${options.maxMinimumYears} years; numbered levels (I, 1, L1) ${options.numberedLevelsAreEntry ? "count" : "do not count"} as entry-level titles`);
console.log(`  "for pooling" postings: ${options.dropPooling ? "dropped" : "checked"}; older than ${options.maxAgeMonths} months: checked (may have closed)\n`);
console.log("Pathway  rows  keep  check  repeat  drop   keep+check  minimum 30  BPO share");
for (const s of summarize(results, rows)) {
  const upper = s.keep + s.check;
  const share = upper ? `${((s.bpo / upper) * 100).toFixed(0)}%` : "–";
  console.log(
    `${s.pathway.padEnd(8)} ${String(s.rows).padStart(4)}  ${String(s.keep).padStart(4)}  ${String(s.check).padStart(5)}  ${String(s.repeat).padStart(6)}  ${String(s.drop).padStart(4)}   ${String(upper).padStart(10)}  ${upper >= 30 ? "met" : `short ${30 - upper}`.padStart(10)}  ${s.pathway === "TS" ? `${share}${s.bpo / Math.max(upper, 1) > 1 / 3 ? " (over a third)" : ""}` : ""}`,
  );
}
const unsaved = results.filter((r) => r.needsSaving && r.status !== "drop" && r.status !== "repeat").length;
console.log(`\n${unsaved} keep/check rows are not saved as a PDF or screenshot yet; only saved postings are coded (rule 6).`);
console.log(`Wrote ${path.join(out, "screening.csv")}. Keep it out of Git: it holds employer names.`);

if (switches.has("worksheets")) {
  const dir = path.join(out, "to-code");
  mkdirSync(dir, { recursive: true });
  for (const p of pathways) {
    const file = path.join(dir, `${p.id}.csv`);
    if (existsSync(file) && !switches.has("force")) fail(`${file} exists. Add --force to overwrite it (codes already entered there would be lost).`);
    const codes = p.competencies.map((c) => c.code);
    const header = ["posting_id", ...codes, ...codes.map((c) => `${c}_level`)];
    const ids = results.filter((r) => r.pathway === p.id && (r.status === "keep" || r.status === "check")).map((r) => r.id);
    writeFileSync(file, toCsv(header, ids.map((id) => [id, ...header.slice(1).map(() => "")])), "utf8");
  }
  console.log(`Wrote coding worksheets to ${dir}. Fill in the codes (0, 1, 2) and stated levels from each saved posting, delete the rows that fail on the page, then copy them to private/postings/ for npm run model:build.`);
}
