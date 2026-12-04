/**
 * npm run study:cards -- --seed <whole number> [--out <folder>]
 *
 * Questionnaire C (Appendix F, Section 1): selects the 30 validation profiles and writes their
 * cards. The selection rules are in src/lib/study/selection.ts:
 *   - eligible: main-phase respondents who ticked the expert-review consent and completed
 *     Parts I to IV (§1.1);
 *   - 15 BSIT Graduating Students and 15 BSIT Fresh Graduates; a group with only 10 to 14
 *     eligible profiles gives all of them, and the other group fills the 30 places (§1.2);
 *   - while a group has fewer than 10 eligible profiles, or both groups together fewer than 30,
 *     the command writes nothing and says how many more are needed: recruitment continues (§1.3);
 *   - the draw within each group and the order of the codes P01 to P30 come from the seed,
 *     which the researchers choose (§1.4, §1.5).
 * Writes to exports/cards-<date-time>/ (ignored by Git):
 *   cards.csv          what the field experts see: code, respondent status, course grades and
 *                      self-ratings. No name, e-mail, UUID or system score.
 *   cards-key.csv      code → UUID (researchers only).
 *   system-scores.csv  the system's scores for each card (researchers only; the experts stay blind).
 *   selection-log.txt  the seed, the eligible pool and the numbers drawn (§1.4: the seed is recorded).
 * Run the selection once and keep the log with the research files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv } from "./lib/csv";
import { fail, loadEnv, parseArgs } from "./lib/env";

loadEnv();
const USAGE = "Usage: npm run study:cards -- --seed <whole number> [--out <folder>]";

async function main() {
  let args: ReturnType<typeof parseArgs>;
  try {
    args = parseArgs(["seed", "out"]);
  } catch (e) {
    fail(`${(e as Error).message}\n  ${USAGE}`);
  }
  const { values, switches, rest } = args;
  const unknown = [...[...switches].map((s) => `--${s}`), ...rest];
  if (unknown.length) {
    fail(`Unknown option: ${unknown.join(" ")}. The number of profiles and the group sizes are fixed by Appendix F.\n  ${USAGE}`);
  }

  const sel = await import("@/lib/study/selection");
  if (values.seed === undefined) fail(`Give --seed: a whole number that the researchers choose and record.\n  ${USAGE}`);
  const seed = Number(values.seed);
  if (!/^\d+$/.test(values.seed) || !sel.isValidSeed(seed)) fail(`--seed must be a whole number from 0 to ${sel.SEED_MAX}.`);

  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  const { decryptResponse } = await import("@/lib/study/service");
  const { COMPETENCY_CODES, PATHWAY_IDS } = await import("@/data/study/pathways");
  const { COURSE_NUMBERS } = await import("@/data/study/courses");

  const db = await getDb();
  const rows = await repo.listResponses(db);
  await db.close();

  // §1.1: pilot testers are not BSIT Respondents; only complete responses (Parts I to IV) count.
  const consenting = rows.filter((r) => r.phase === "main" && r.expertReviewConsent);
  const notComplete = consenting.filter((r) => r.status !== "completed").length;
  const eligible = consenting
    .filter((r) => r.status === "completed")
    .map((r) => {
      const { answers, results } = decryptResponse(r);
      const group = answers.profile?.status;
      if (group !== "graduating" && group !== "fresh_graduate") throw new Error(`Response ${r.respondentId} is complete but has no respondent status.`);
      return { id: r.respondentId, group, answers, results };
    });

  const counts = {
    graduating: eligible.filter((e) => e.group === "graduating").length,
    fresh_graduate: eligible.filter((e) => e.group === "fresh_graduate").length,
  };
  console.log("Eligible profiles (main phase, expert-review consent, Parts I to IV complete):");
  for (const g of sel.PROFILE_GROUPS) console.log(`  ${sel.GROUP_NAMES[g]}: ${counts[g]}`);

  const plan = sel.selectionPlan(counts);
  if (!plan.ready) {
    console.log("\nThe selection must wait (Appendix F, Section 1.3). Recruitment continues:");
    for (const reason of plan.reasons) console.log(`  - ${reason}`);
    if (notComplete) console.log(`  ${notComplete} other respondent(s) ticked the expert-review box but have not completed Part IV yet.`);
    console.log("Nothing was written. A gap is never filled with invented profiles.");
    process.exit(1);
  }

  const selection = sel.selectProfiles(eligible, seed);
  const { take, cards } = selection;

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = values.out ?? path.join("exports", `cards-${stamp}`);
  mkdirSync(out, { recursive: true });

  const status = (s: string) => (s === "graduating" ? "BSIT Graduating Student" : "BSIT Fresh Graduate");
  writeFileSync(
    path.join(out, "cards.csv"),
    toCsv(
      ["code", "respondent_status", ...COURSE_NUMBERS.map((n) => `course_${n}`), ...COMPETENCY_CODES],
      cards.map((c) => [c.code, status(c.group), ...COURSE_NUMBERS.map((n) => c.answers.grades?.entries[n] ?? ""), ...COMPETENCY_CODES.map((k) => c.answers.selfRatings?.[k] ?? "")]),
    ),
    "utf8",
  );
  writeFileSync(path.join(out, "cards-key.csv"), toCsv(["code", "respondent_id"], cards.map((c) => [c.code, c.id])), { encoding: "utf8", mode: 0o600 });
  writeFileSync(
    path.join(out, "system-scores.csv"),
    toCsv(
      ["code", ...PATHWAY_IDS.map((p) => `S_${p}`), ...PATHWAY_IDS.map((p) => `rank_${p}`), "recommended"],
      cards.map((c) => {
        const r = c.results?.result;
        const get = (id: string) => r?.pathways.find((p) => p.pathway === id);
        const s6 = (x: number | undefined) => (x === undefined ? "" : Math.round(x * 1e6) / 1e6);
        return [c.code, ...PATHWAY_IDS.map((p) => s6(get(p)?.S)), ...PATHWAY_IDS.map((p) => get(p)?.rank ?? ""), r?.recommended.join("|") ?? ""];
      }),
    ),
    "utf8",
  );

  let rule = "Both groups have at least 15 eligible profiles, so 15 were drawn from each.";
  if (take.fresh_graduate === counts.fresh_graduate && counts.fresh_graduate < sel.GROUP_TARGET) {
    rule = `Only ${counts.fresh_graduate} BSIT Fresh Graduates are eligible (fewer than 15), so all of them are used and BSIT Graduating Students fill the other ${take.graduating} places.`;
  } else if (take.graduating === counts.graduating && counts.graduating < sel.GROUP_TARGET) {
    rule = `Only ${counts.graduating} BSIT Graduating Students are eligible (fewer than 15), so all of them are used and BSIT Fresh Graduates fill the other ${take.fresh_graduate} places.`;
  }
  const { placeholderMode } = await import("@/lib/study/settings");
  const log = [
    ...(placeholderMode() ? ["PLACEHOLDER DATA: these profiles are made up to show the procedure. Never send them to the field experts as study cards.", ""] : []),
    "GrowTern: selection of the 30 validation profiles (Questionnaire C, Appendix F, Section 1)",
    `Date and time: ${new Date().toISOString()}`,
    `Seed: ${seed}`,
    "",
    "Eligible pool (§1.1): main-phase respondents who ticked the expert-review consent and completed Parts I to IV.",
    `  BSIT Graduating Students: ${counts.graduating}`,
    `  BSIT Fresh Graduates: ${counts.fresh_graduate}`,
    "",
    `Drawn (§1.2): ${take.graduating} BSIT Graduating Students and ${take.fresh_graduate} BSIT Fresh Graduates.`,
    rule,
    "",
    "Draw (§1.4, §1.5): the random number generator is mulberry32 (seededRandom in src/lib/study/ahp.ts), started",
    "with the seed. The eligible profiles of each group are sorted by UUID and shuffled (Fisher-Yates), BSIT Graduating",
    "Students first. The first profiles of each shuffled group are taken. The 30 taken profiles are shuffled again, and",
    "the codes P01 to P30 follow that order. Only the UUID and the group were used, no system score.",
    "",
    "Not checked by this command yet: every block of the Section 5 block plan must contain both groups (§1.5).",
    "Run the selection once. Drawing again with another seed after seeing the system's scores would break §1.4.",
    "",
    "Eligible UUIDs, in the sorted order the draw started from:",
    "  BSIT Graduating Students",
    ...selection.pool.graduating.map((p) => `    ${p.id}`),
    "  BSIT Fresh Graduates",
    ...selection.pool.fresh_graduate.map((p) => `    ${p.id}`),
    "",
  ].join("\r\n");
  writeFileSync(path.join(out, "selection-log.txt"), log, { encoding: "utf8", mode: 0o600 });

  console.log(`\nDrew ${take.graduating} BSIT Graduating Students and ${take.fresh_graduate} BSIT Fresh Graduates with seed ${seed}.`);
  console.log(rule);
  console.log(`\nWrote ${out}/`);
  console.log("  cards.csv (for the field experts), cards-key.csv, system-scores.csv and selection-log.txt (researchers only)");
  console.log("Not checked yet: every block of the block plan must contain both groups (Appendix F §1.5).");
  console.log("Run the selection once and keep selection-log.txt. If an owner withdraws the expert-review consent");
  console.log("before the cards are sent, make the cards again with the same seed and keep both logs.");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
