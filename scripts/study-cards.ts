/**
 * npm run study:cards -- --seed <n> [--count 30] [--min-per-group 10] [--include-submitted] [--out <folder>]
 *
 * Profile cards for Questionnaire C (Appendix F). Picks main-phase responses whose owners
 * agreed to the optional expert review, with a seeded random draw that keeps at least
 * --min-per-group cards for each respondent status, and gives each card a random code
 * (P01, P02, ...). Writes to exports/cards-<date-time>/ (ignored by Git):
 *   cards.csv          what the field experts see: code, respondent status, course grades and
 *                      self-ratings. No name, e-mail, UUID or system score.
 *   cards-key.csv      code → UUID (researchers only).
 *   system-scores.csv  the system's scores for each card (researchers only; the experts stay
 *                      blind to them).
 * By default only completed responses (Parts I to V) are used; --include-submitted also
 * uses responses submitted without Part V. Record the seed in the research files.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { toCsv } from "./lib/csv";
import { fail, loadEnv, parseArgs } from "./lib/env";

loadEnv();
const { values, switches } = parseArgs(["seed", "count", "min-per-group", "out"]);

async function main() {
  if (values.seed === undefined) fail("Give --seed <whole number> and record it in the research files.");
  const seed = Number(values.seed);
  const count = Number(values.count ?? 30);
  const minPerGroup = Number(values["min-per-group"] ?? 10);
  if (![seed, count, minPerGroup].every(Number.isInteger) || count < 1) fail("--seed, --count and --min-per-group must be whole numbers.");

  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  const { decryptResponse } = await import("@/lib/study/service");
  const { seededRandom } = await import("@/lib/study/ahp");
  const { COMPETENCY_CODES, PATHWAY_IDS } = await import("@/data/study/pathways");
  const { COURSE_NUMBERS } = await import("@/data/study/courses");

  const db = await getDb();
  const rows = await repo.listResponses(db);
  await db.close();

  const eligible = rows
    .filter((r) => r.phase === "main" && r.expertReviewConsent && (r.status === "completed" || (switches.has("include-submitted") && r.status === "submitted")))
    .map((r) => ({ row: r, ...decryptResponse(r) }))
    .sort((a, b) => a.row.respondentId.localeCompare(b.row.respondentId)); // fixed order before the seeded draw

  const rand = seededRandom(seed);
  const shuffle = <T>(list: T[]) => {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const groups = {
    graduating: shuffle(eligible.filter((e) => e.answers.part1?.status === "graduating")),
    fresh_graduate: shuffle(eligible.filter((e) => e.answers.part1?.status === "fresh_graduate")),
  };
  for (const [name, list] of Object.entries(groups)) {
    if (list.length < minPerGroup) console.log(`! Only ${list.length} eligible ${name} response(s); the minimum per group is ${minPerGroup}.`);
  }
  const picked = [...groups.graduating.slice(0, minPerGroup), ...groups.fresh_graduate.slice(0, minPerGroup)];
  const remaining = shuffle([...groups.graduating.slice(minPerGroup), ...groups.fresh_graduate.slice(minPerGroup)]);
  picked.push(...remaining.slice(0, Math.max(0, count - picked.length)));
  const cards = shuffle(picked.slice(0, count)).map((e, i) => ({ ...e, code: `P${String(i + 1).padStart(2, "0")}` }));
  if (cards.length < count) console.log(`! ${cards.length} card(s) made; ${count} were asked for.`);

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const out = values.out ?? path.join("exports", `cards-${stamp}`);
  mkdirSync(out, { recursive: true });

  const status = (s: string | undefined) => (s === "graduating" ? "BSIT Graduating Student" : s === "fresh_graduate" ? "BSIT Fresh Graduate" : "");
  writeFileSync(
    path.join(out, "cards.csv"),
    toCsv(
      ["code", "respondent_status", ...COURSE_NUMBERS.map((n) => `course_${n}`), ...COMPETENCY_CODES],
      cards.map((c) => [c.code, status(c.answers.part1?.status), ...COURSE_NUMBERS.map((n) => c.answers.part4?.entries[n] ?? ""), ...COMPETENCY_CODES.map((k) => c.answers.part3?.[k] ?? "")]),
    ),
    "utf8",
  );
  writeFileSync(path.join(out, "cards-key.csv"), toCsv(["code", "respondent_id"], cards.map((c) => [c.code, c.row.respondentId])), { encoding: "utf8", mode: 0o600 });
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
  console.log(`Made ${cards.length} profile card(s) from ${eligible.length} eligible response(s) with seed ${seed}: ${out}/`);
  console.log("  cards.csv (for the field experts), cards-key.csv and system-scores.csv (researchers only)");
  console.log("If an owner withdraws the expert-review consent before the cards are sent, make the cards again.");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
