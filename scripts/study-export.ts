/**
 * npm run study:export [-- options]
 *
 * Researcher-only export for analysis (Chapter 3, 3.5 Phase 3 Step 4). Writes to
 * exports/<date-time>/ (ignored by Git):
 *   responses.csv  one row per respondent, keyed by the random UUID, with no name or e-mail:
 *                  consent and timestamps, Parts I to V, the stored scores and ranking, the
 *                  SUS score and the straight-lining flag (same rating on all 22 items).
 *   baselines.csv  the same respondents scored with the baselines of Section 3.6.7 (direct-
 *                  rating and equal weights; self-ratings only; grades first) and the grade-
 *                  weight check of 3.6.6 (0.3 and 0.7), one row per respondent and variant.
 *   key.csv        UUID → name and e-mail. Personal data: keep it apart from the other files.
 * Options:
 *   --include-pilot       also export pilot records (left out by default)
 *   --pilot-only          export only pilot records (for the pilot report)
 *   --include-incomplete  also export responses that were not submitted
 *   --out <folder>        another output folder
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv } from "./lib/csv";
import { fail, loadEnv, parseArgs } from "./lib/env";
import type { CourseEntries, Ratings } from "@/lib/study/scoring";

loadEnv();
const { values, switches } = parseArgs(["out"]);

async function main() {
  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  const { decryptResponse } = await import("@/lib/study/service");
  const { scoreRespondent, isStraightLined } = await import("@/lib/study/scoring");
  const { studyModel, modelChecksum } = await import("@/data/study/model");
  const { placeholderMode } = await import("@/lib/study/settings");
  const { COMPETENCY_CODES, PATHWAY_IDS } = await import("@/data/study/pathways");
  const { COURSE_NUMBERS } = await import("@/data/study/courses");
  const { CHALLENGES, STRATEGIES, susScore } = await import("@/data/study/survey");

  const db = await getDb();
  const all = await repo.listResponses(db);
  const links = await repo.listLinks(db);
  await db.close();

  const rows = all.filter((r) => {
    const wantedPhase = switches.has("pilot-only") ? r.phase === "pilot" : switches.has("include-pilot") || r.phase === "main";
    return wantedPhase && (switches.has("include-incomplete") || r.status !== "in_progress");
  });

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = values.out ?? path.join("exports", stamp);
  mkdirSync(out, { recursive: true });

  const iso = (d: Date | null) => (d ? d.toISOString() : "");
  /** Scores to 6 decimals, the precision at which ties are decided. */
  const r6 = (x: number | undefined) => (x === undefined ? "" : Math.round(x * 1e6) / 1e6);
  const minutes = (a: Date | null, b: Date | null) => (a && b ? Math.round(((b.getTime() - a.getTime()) / 60000) * 10) / 10 : "");

  const header = [
    "respondent_id", "phase", "status", "consent_version", "consented_at", "expert_review_consent",
    "part1_saved_at", "part2_saved_at", "part3_saved_at", "part4_saved_at", "submitted_at", "results_viewed_at", "usability_saved_at",
    "minutes_consent_to_submit", "minutes_consent_to_part_v", "model_version", "model_checksum",
    "respondent_status", "grad_month", "grad_year", "current_job",
    ...CHALLENGES.map((c) => c.code), "challenges_other", ...STRATEGIES.map((s) => s.code), "strategies_other",
    ...COMPETENCY_CODES, "straight_lined",
    ...COURSE_NUMBERS.map((n) => `course_${n}`), "part4_confirmed",
    ...PATHWAY_IDS.map((p) => `S_${p}`), ...PATHWAY_IDS.map((p) => `RF_${p}`), ...PATHWAY_IDS.map((p) => `rank_${p}`), "recommended",
    ...Array.from({ length: 10 }, (_, i) => `SUS${i + 1}`), "sus_score", "item11",
  ];
  const baselineHeader = ["respondent_id", "variant", ...PATHWAY_IDS.map((p) => `S_${p}`), ...PATHWAY_IDS.map((p) => `rank_${p}`), "recommended"];

  const table: unknown[][] = [];
  const baselines: unknown[][] = [];
  let modelMismatch = 0;

  for (const r of rows) {
    const { answers: a, results } = decryptResponse(r);
    const ratings = a.part3 ?? {};
    const entries = a.part4?.entries ?? {};
    const result = results?.result ?? null;
    const byPathway = (id: string) => result?.pathways.find((p) => p.pathway === id);
    table.push([
      r.respondentId, r.phase, r.status, r.consentVersion, iso(r.consentedAt), r.expertReviewConsent ? 1 : 0,
      iso(r.part1SavedAt), iso(r.part2SavedAt), iso(r.part3SavedAt), iso(r.part4SavedAt), iso(r.submittedAt), iso(r.resultsViewedAt), iso(r.usabilitySavedAt),
      minutes(r.consentedAt, r.submittedAt), minutes(r.consentedAt, r.usabilitySavedAt), r.modelVersion ?? "", r.modelChecksum ?? "",
      a.part1?.status ?? "", a.part1?.gradMonth ?? "", a.part1?.gradYear ?? "", a.part1?.currentJob ?? "",
      ...CHALLENGES.map((c) => (a.part2 ? (a.part2.challenges.includes(c.code) ? 1 : 0) : "")), a.part2?.challengesOther ?? "",
      ...STRATEGIES.map((s) => (a.part2 ? (a.part2.strategies.includes(s.code) ? 1 : 0) : "")), a.part2?.strategiesOther ?? "",
      ...COMPETENCY_CODES.map((c) => ratings[c] ?? ""),
      Object.keys(ratings).length === COMPETENCY_CODES.length ? (isStraightLined(ratings as Ratings) ? 1 : 0) : "",
      ...COURSE_NUMBERS.map((n) => entries[n] ?? ""), a.part4?.confirmed ? 1 : 0,
      ...PATHWAY_IDS.map((p) => r6(byPathway(p)?.S)), ...PATHWAY_IDS.map((p) => r6(byPathway(p)?.RF)), ...PATHWAY_IDS.map((p) => byPathway(p)?.rank ?? ""),
      result?.recommended.join("|") ?? "",
      ...Array.from({ length: 10 }, (_, i) => a.part5?.sus[i] ?? ""), a.part5 ? susScore(a.part5.sus) : "", a.part5?.item11 ?? "",
    ]);

    if (result && r.status !== "in_progress") {
      if (r.modelChecksum && r.modelChecksum !== modelChecksum) modelMismatch++;
      const variants: [string, Parameters<typeof scoreRespondent>[3]][] = [
        ["ahp", { weightSet: "ahp" }],
        ["direct_rating", { weightSet: "directRating" }],
        ["equal", { weightSet: "equal" }],
        ["self_only", { mode: "selfOnly" }],
        ["grades_first", { mode: "gradesFirst" }],
        ["grade_weight_0.3", { gradeWeight: 0.3 }],
        ["grade_weight_0.7", { gradeWeight: 0.7 }],
      ];
      for (const [name, options] of variants) {
        const v = scoreRespondent(ratings as Ratings, entries as CourseEntries, studyModel, options);
        const get = (id: string) => v.pathways.find((p) => p.pathway === id)!;
        baselines.push([r.respondentId, name, ...PATHWAY_IDS.map((p) => r6(get(p).S)), ...PATHWAY_IDS.map((p) => get(p).rank), v.recommended.join("|")]);
      }
    }
  }

  const exported = new Set(rows.map((r) => r.respondentId));
  const key = links.filter((l) => exported.has(l.respondentId)).map((l) => [l.respondentId, l.fullName, l.email]);

  writeFileSync(path.join(out, "responses.csv"), toCsv(header, table), "utf8");
  writeFileSync(path.join(out, "baselines.csv"), toCsv(baselineHeader, baselines), "utf8");
  writeFileSync(path.join(out, "key.csv"), toCsv(["respondent_id", "full_name", "email"], key), { encoding: "utf8", mode: 0o600 });
  writeFileSync(
    path.join(out, "README.txt"),
    [
      ...(placeholderMode() ? ["PLACEHOLDER DATA: every record below is made up to show the export format. It is not study data.", ""] : []),
      `GrowTern export, ${new Date().toISOString()}`,
      `Records: ${rows.length} (${switches.has("pilot-only") ? "pilot only" : switches.has("include-pilot") ? "pilot included" : "main phase only"}${switches.has("include-incomplete") ? ", incomplete included" : ", submitted only"}).`,
      `Installed model: ${studyModel.version} (${studyModel.kind}), checksum ${modelChecksum}.`,
      "",
      "responses.csv and baselines.csv are pseudonymized: keyed by UUID, without names or e-mail addresses.",
      "key.csv links each UUID to a name and e-mail. It is personal data: store it apart from the other files,",
      "share it with no one outside the research team, and delete it with the rest of the data when the study ends.",
      "Rank: 1 = best; tied pathways share the average rank. S = match score (0 to 5); RF = requirement fit (0 to 100).",
      "Baselines use the installed model; the 'ahp' variant should equal the stored scores in responses.csv.",
    ].join("\r\n"),
    "utf8",
  );

  console.log(`Exported ${rows.length} record(s) to ${out}/`);
  console.log("  responses.csv, baselines.csv (pseudonymized), key.csv (personal data: keep it apart), README.txt");
  if (modelMismatch) console.log(`! ${modelMismatch} record(s) were scored with a different model than the installed one; their baselines use the installed model.`);
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
