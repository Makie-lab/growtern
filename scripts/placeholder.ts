/**
 * Placeholder data: made-up records that show how the whole study runs before the real
 * data exist. They live in their own SQL Server database (growtern_placeholder) and in
 * exports/placeholder/, never in the study's database, and are labelled as placeholder
 * everywhere. Appendix F §1.3 forbids invented profiles in the study itself, so nothing
 * made here may be reported as study data or sent to the field experts.
 *
 *   npm run placeholder:create   (re)build the placeholder database and files:
 *                                54 made-up respondents (50 complete: 35 BSIT Graduating Students and
 *                                15 BSIT Fresh Graduates, the paper's minimum; 4 incomplete), scored
 *                                with the model from the made-up postings in docs/placeholder; then the
 *                                real study:export and study:cards on them, and a made-up six-expert panel
 *                                with its readiness ratings in the Questionnaire B format.
 *   npm run placeholder:start    open the system on the placeholder data at http://localhost:3001
 *                                (run npm run build first). The study's own app is unaffected.
 *   npm run placeholder:remove   delete the placeholder database and exports/placeholder/.
 */
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { readCsvObjects, toCsv } from "./lib/csv";
import { fail, loadEnv } from "./lib/env";
import type { CourseEntries, Ratings } from "@/lib/study/scoring";

loadEnv();
// Everything below runs in placeholder mode: the database is growtern_placeholder and the
// model is the placeholder model, whatever .env says.
process.env.PLACEHOLDER_MODE = "on";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "exports", "placeholder");
const DATA_SEED = 20261130;
const CARDS_SEED = 20261205;
const PORT = "3001";

async function guard() {
  const { dbProvider } = await import("@/lib/db");
  const { PLACEHOLDER_DATABASE } = await import("@/lib/study/settings");
  if (dbProvider() !== "mssql") fail("Placeholder data run on the local SQL Server only (DB_PROVIDER=mssql in .env).");
  if ((process.env.MSSQL_DATABASE || "growtern").toLowerCase() === PLACEHOLDER_DATABASE) {
    fail(`MSSQL_DATABASE in .env is ${PLACEHOLDER_DATABASE}. Give the study's database another name; that name is reserved for the placeholder data.`);
  }
  return PLACEHOLDER_DATABASE;
}

async function dropDatabase(name: string): Promise<boolean> {
  const sql = (await import("mssql")).default;
  const { mssqlSettingsFromEnv } = await import("@/lib/db/mssql");
  const admin = mssqlSettingsFromEnv(process.env, true);
  if (!admin.password) fail("MSSQL_ADMIN_PASSWORD is empty in .env (the SQL Server administrator password).");
  const pool = await new sql.ConnectionPool({
    server: admin.host,
    port: admin.port,
    user: admin.user,
    password: admin.password,
    database: "master",
    options: { encrypt: admin.encrypt, trustServerCertificate: admin.trustServerCertificate },
    connectionTimeout: 20_000,
  }).connect();
  try {
    const found = await pool.request().input("db", sql.NVarChar(128), name).query("SELECT DB_ID(@db) AS id");
    if (found.recordset[0].id === null) return false;
    await pool.request().batch(`ALTER DATABASE [${name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${name}];`);
    return true;
  } finally {
    await pool.close();
  }
}

/** Run one of the researcher tools on the placeholder data, exactly as on real data. */
function runTool(script: string, args: string[]) {
  const tsx = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  const r = spawnSync(process.execPath, [tsx, "--tsconfig", "tsconfig.json", script, ...args], {
    env: { ...process.env, PLACEHOLDER_MODE: "on" },
    encoding: "utf8",
  });
  if (r.status !== 0) fail(`${script} failed:\n${r.stdout}${r.stderr}`);
  return r.stdout;
}

// ───────────────────────────── create ─────────────────────────────

type Group = "graduating" | "fresh_graduate";
type Finish = "complete" | "submitted" | "stopped_part2" | "stopped_part3";

interface Plan {
  n: number;
  group: Group;
  finish: Finish;
  expertReview: boolean;
}

/** Who the 54 placeholder respondents are. */
function respondentPlan(): Plan[] {
  const plan: Plan[] = [];
  for (let n = 1; n <= 35; n++) plan.push({ n, group: "graduating", finish: "complete", expertReview: ![4, 12, 23, 31].includes(n) });
  for (let n = 36; n <= 50; n++) plan.push({ n, group: "fresh_graduate", finish: "complete", expertReview: ![39, 47].includes(n) });
  plan.push({ n: 51, group: "graduating", finish: "stopped_part2", expertReview: true });
  plan.push({ n: 52, group: "graduating", finish: "stopped_part3", expertReview: false });
  plan.push({ n: 53, group: "graduating", finish: "submitted", expertReview: true });
  plan.push({ n: 54, group: "fresh_graduate", finish: "submitted", expertReview: true });
  return plan;
}

async function create() {
  const database = await guard();
  const { seededRandom } = await import("@/lib/study/ahp");
  const { setupMssql } = await import("@/lib/db/setup");
  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  const auth = await import("@/lib/auth/core");
  const study = await import("@/lib/study/service");
  const { studyModel, modelChecksum } = await import("@/data/study/model");
  const { pathways, COMPETENCY_CODES } = await import("@/data/study/pathways");
  const { courses } = await import("@/data/study/courses");
  const { CHALLENGES, STRATEGIES } = await import("@/data/study/survey");
  const { PLACEHOLDER_PASSWORD } = await import("@/lib/study/settings");
  if (studyModel.kind !== "placeholder") fail("src/data/study/model.placeholder.json does not hold a placeholder model.");

  console.log(`Placeholder database: ${database} (the study's database is not touched).`);
  if (await dropDatabase(database)) console.log("  removed the previous placeholder data");
  await setupMssql(process.env, () => undefined);
  const db = await getDb();

  const rand = seededRandom(DATA_SEED);
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
  const pick = <T>(items: [T, number][]): T => {
    let r = rand();
    for (const [item, p] of items) if ((r -= p) < 0) return item;
    return items[items.length - 1][0];
  };
  const level = (x: number) => clamp(Math.round(x), 1, 5);
  const grade = (s: number): string | null =>
    s >= 4.6 ? "1.00" : s >= 4.25 ? "1.25" : s >= 3.9 ? "1.50" : s >= 3.5 ? "1.75" : s >= 3.1 ? "2.00" : s >= 2.7 ? "2.25" : s >= 2.3 ? "2.50" : s >= 1.9 ? "2.75" : s >= 1.4 ? "3.00" : null;

  // How often each Part II item is checked (made up, to give the frequency tables some shape).
  const challengeRate: Record<string, number> = { C1: 0.6, C2: 0.45, C3: 0.55, C4: 0.4, C5: 0.5, C6: 0.35, C7: 0.3, C8: 0.25, C9: 0.5, C10: 0.45 };
  const strategyRate: Record<string, number> = { S1: 0.55, S2: 0.4, S3: 0.35, S4: 0.3, S5: 0.25, S6: 0.3, S7: 0.5, S8: 0.45, S9: 0.6, S10: 0.4 };
  const others: Record<number, { challengesOther?: string; strategiesOther?: string }> = {
    8: { challengesOther: "Placeholder: not sure whether to work abroad" },
    20: { strategiesOther: "Placeholder: asked a relative who works in IT" },
    41: { challengesOther: "Placeholder: no laptop for practice at home" },
  };
  const ratingBias: Record<string, number> = { TS5: 0.4, SA5: 0.3, SD5: 0.1, SD6: -0.1, TS6: -0.3, DA2: -0.3, SA4: -0.4 };
  const jobs: (string | null)[] = ["SD", "SD", "SD", "SD", "TS", "TS", "TS", "DA", "DA", "SA", "other_it", "other_it", "non_it", "not_working", null, "SD"];
  // Courses still ahead (graduating) or not chosen (both groups): [not yet, not passed/not taken].
  const ahead: Record<number, { graduating: [number, number]; fresh_graduate: [number, number] }> = {
    6: { graduating: [0, 0.3], fresh_graduate: [0, 0.3] },
    9: { graduating: [0.15, 0], fresh_graduate: [0, 0] },
    10: { graduating: [0.15, 0], fresh_graduate: [0, 0] },
    11: { graduating: [0.3, 0.25], fresh_graduate: [0, 0.45] },
    15: { graduating: [0.2, 0], fresh_graduate: [0, 0] },
    16: { graduating: [0.1, 0], fresh_graduate: [0, 0] },
    17: { graduating: [0.55, 0.25], fresh_graduate: [0, 0.55] },
  };

  const ctx = { phase: "main" as const, model: studyModel, modelChecksum, withdrawalOpen: true, placeholder: true };
  const end = Date.now() - 60 * 60 * 1000;
  // Graduation months relative to today, so Part I's windows hold whenever this runs:
  // fresh graduates 4 or 8 months ago, graduating students 7 months ahead.
  const month = (offset: number) => {
    const d = new Date(end);
    const m = d.getUTCFullYear() * 12 + d.getUTCMonth() + offset;
    return { gradYear: Math.floor(m / 12), gradMonth: (m % 12) + 1 };
  };
  const plan = respondentPlan();
  let jobIndex = 0;

  for (const r of plan) {
    const nn = String(r.n).padStart(2, "0");
    const fresh = r.group === "fresh_graduate";
    // Latent readiness: one stronger pathway, a general level, a little more for fresh graduates.
    const primary = pick<string>([["SD", 0.4], ["TS", 0.2], ["SA", 0.2], ["DA", 0.2]]);
    const general = normal() * 0.6;
    const ability: Record<string, number> = {};
    for (const p of pathways) ability[p.id] = 2.5 + general + (p.id === primary ? 0.9 : 0) + (fresh ? 0.25 : 0) + normal() * 0.35;

    const straight = r.n === 17;
    const ratings = Object.fromEntries(COMPETENCY_CODES.map((c) => [c, straight ? 3 : level(ability[c.slice(0, 2)] + (ratingBias[c] ?? 0) + normal() * 0.6)]));
    const entries: Record<number, string> = {};
    for (const k of courses) {
      const [notYet, notTaken] = ahead[k.no]?.[r.group] ?? [0, 0];
      const u = rand();
      if (u < notYet) entries[k.no] = "not_yet";
      else if (u < notYet + notTaken) entries[k.no] = "not_passed";
      else {
        const pathwayAbility = k.competencies.map((c) => ability[c.slice(0, 2)]).reduce((a, b) => a + b, 0) / k.competencies.length;
        entries[k.no] = grade(pathwayAbility + 0.3 + normal() * 0.55) ?? "not_passed";
      }
    }
    const part2 = {
      challenges: CHALLENGES.map((c) => c.code).filter((c) => rand() < challengeRate[c]),
      strategies: STRATEGIES.map((s) => s.code).filter((s) => rand() < strategyRate[s]),
      challengesOther: others[r.n]?.challengesOther ?? "",
      strategiesOther: others[r.n]?.strategiesOther ?? "",
    };
    const part1 = fresh
      ? { status: r.group, ...month(r.n % 3 === 0 ? -8 : -4), currentJob: jobs[jobIndex++ % jobs.length] }
      : { status: r.group, ...month(7), currentJob: null };
    const attitude = 0.7 + normal() * 0.55;
    const sus = Array.from({ length: 10 }, (_, i) => level(i % 2 === 0 ? 3.2 + attitude + normal() * 0.55 : 2.8 - attitude + normal() * 0.55));
    const item11 = level(3.7 + 0.5 * attitude + normal() * 0.7);

    // One sitting of 30 to 45 minutes, spread over the 20 days before now.
    let t = end - (20 - (r.n * 20) / 55) * 24 * 60 * 60 * 1000 - rand() * 6 * 60 * 60 * 1000;
    const at = (minMinutes: number, maxMinutes: number) => new Date((t += (minMinutes + rand() * (maxMinutes - minMinutes)) * 60 * 1000));

    const session = await auth.signUp(
      db,
      { fullName: `Placeholder Respondent ${nn}`, email: `respondent${nn}@placeholder.invalid`, password: PLACEHOLDER_PASSWORD, confirmPassword: PLACEHOLDER_PASSWORD },
      at(0, 1),
    );
    const id = session.account.accountId;
    await study.saveConsent(db, id, { eligibility: true, participation: true, expertReview: r.expertReview }, ctx, at(1, 3));
    await study.savePart(db, id, "part1", part1, at(2, 4));
    await study.savePart(db, id, "part2", part2, at(3, 6));
    if (r.finish !== "stopped_part2") {
      const rated = r.finish === "stopped_part3" ? Object.fromEntries(Object.entries(ratings).slice(0, 15)) : ratings;
      await study.savePart(db, id, "part3", rated, at(9, 16));
    }
    if (r.finish === "complete" || r.finish === "submitted") {
      await study.savePart(db, id, "part4", { entries, confirmed: true }, at(6, 10));
      await study.submit(db, id, ctx, at(1, 2));
      if (r.finish === "complete") {
        await study.markViewed(db, id, at(3, 6));
        await study.saveUsability(db, id, { sus, item11 }, at(3, 5));
      }
    }
    await repo.deleteSessionsForAccount(db, id);
  }
  const counts = await repo.countRows(db);
  await db.close();
  console.log(`  ${counts.accounts} placeholder respondents: 50 complete (35 BSIT Graduating Students, 15 BSIT Fresh Graduates) and 4 incomplete`);

  // The real researcher tools, run on the placeholder data.
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  runTool("scripts/study-export.ts", ["--out", path.join(OUT, "export")]);
  console.log("  study:export → exports/placeholder/export/");
  const cardsOut = runTool("scripts/study-cards.ts", ["--seed", String(CARDS_SEED), "--out", path.join(OUT, "cards")]);
  const drew = cardsOut.split("\n").find((l) => l.startsWith("Drew")) ?? "";
  console.log(`  study:cards (seed ${CARDS_SEED}) → exports/placeholder/cards/: ${drew.replace(/^Drew /, "drew ")}`);

  const panel = await expertRatings(seededRandom(DATA_SEED + 1));
  writeReadme(panel);
  console.log("  six made-up field experts and their readiness ratings → exports/placeholder/experts/");
  console.log(`\nDone. To see the placeholder data in the system: npm run build (once), then npm run placeholder:start`);
  console.log(`and open http://localhost:${PORT}. Sign in as respondent01@placeholder.invalid to respondent54@placeholder.invalid`);
  console.log(`with the password ${PLACEHOLDER_PASSWORD}. Remove everything with npm run placeholder:remove.`);
}

interface PanelSummary {
  blocks: { block: string; codes: string[]; mixed: boolean }[];
}

/**
 * A made-up six-expert panel (Questionnaire B screening) and its grading rows (Appendix F §3),
 * assigned as in the Appendix F §5 table for the planned six-expert panel: blocks of 5 profiles,
 * expert e rates blocks e, e + 1 and e + 2. Each made-up expert reads only the card: the self-ratings
 * and the grades, with "Not yet taken" and "Did not pass or not taken" treated as missing evidence.
 */
async function expertRatings(rand: () => number): Promise<PanelSummary> {
  const { compositeScores } = await import("@/lib/study/scoring");
  const { pathways, COMPETENCY_CODES } = await import("@/data/study/pathways");
  const { COURSE_NUMBERS } = await import("@/data/study/courses");
  const cards = readCsvObjects(readFileSync(path.join(OUT, "cards", "cards.csv"), "utf8"));
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

  const experts = [
    { code: "E1", pathway: "Software Development", role: "Software engineer (placeholder)", years: "6 to 10 years", leniency: -0.15 },
    { code: "E2", pathway: "Technical Support", role: "IT support specialist (placeholder)", years: "3 to 5 years", leniency: 0.2 },
    { code: "E3", pathway: "Systems Analysis", role: "Systems analyst (placeholder)", years: "6 to 10 years", leniency: 0 },
    { code: "E4", pathway: "Data", role: "Data analyst (placeholder)", years: "3 to 5 years", leniency: -0.1 },
    { code: "E5", pathway: "Software Development", role: "Web developer (placeholder)", years: "3 to 5 years", leniency: 0.15 },
    { code: "E6", pathway: "Data", role: "Database administrator (placeholder)", years: "More than 10 years", leniency: -0.25 },
  ];
  const blocks = Array.from({ length: 6 }, (_, b) => cards.slice(b * 5, b * 5 + 5));
  const readiness = new Map(
    cards.map((card) => {
      const ratings = Object.fromEntries(COMPETENCY_CODES.map((c) => [c, Number(card[c])]));
      const entries = Object.fromEntries(COURSE_NUMBERS.map((n) => [n, card[`course_${n}`]]));
      const C = compositeScores(ratings as Ratings, entries as CourseEntries);
      return [card.code, pathways.map((p) => p.competencies.reduce((s, c) => s + C[c.code].C, 0) / p.competencies.length)];
    }),
  );

  const rows: (string | number)[][] = [];
  const panelRows: (string | number)[][] = [];
  experts.forEach((e, i) => {
    const assigned = [i, (i + 1) % 6, (i + 2) % 6];
    const set = assigned.flatMap((b) => blocks[b]);
    // Profiles are presented in random order within each expert's set (Appendix F §5).
    for (let j = set.length - 1; j > 0; j--) {
      const k = Math.floor(rand() * (j + 1));
      [set[j], set[k]] = [set[k], set[j]];
    }
    for (const card of set) {
      const r = readiness.get(card.code)!;
      rows.push([card.code, e.code, ...r.map((x) => Math.min(5, Math.max(1, Math.round(x + e.leniency + normal() * 0.5))))]);
    }
    panelRows.push([e.code, "Yes", e.years, e.pathway, e.role, "No", "Yes", "Yes", assigned.map((b) => `B${b + 1}`).join(" "), set.length]);
  });

  const dir = path.join(OUT, "experts");
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    path.join(dir, "expert-panel.csv"),
    toCsv(["Expert code", "BSIT degree", "Years of professional experience", "Current pathway", "Current job title or role", "Conflict of interest", "Consent", "Confidentiality undertaking", "Blocks rated", "Profiles rated"], panelRows),
  );
  writeFileSync(
    path.join(dir, "expert-ratings.csv"),
    toCsv(["Profile code", "Expert code", "Software Development", "Technical Support", "Systems Analysis", "Data"], rows),
  );
  return {
    blocks: blocks.map((b, i) => ({
      block: `B${i + 1}`,
      codes: b.map((c) => c.code),
      mixed: new Set(b.map((c) => c.respondent_status)).size === 2,
    })),
  };
}

function writeReadme(panel: PanelSummary) {
  const unmixed = panel.blocks.filter((b) => !b.mixed).map((b) => b.block);
  const text = [
    "PLACEHOLDER DATA. Everything in this folder is made up to show how the study runs before the real data exist.",
    "It is not study data: do not report it in Chapter 4 and never send these cards to the field experts.",
    "Appendix F §1.3 forbids invented profiles in the study itself.",
    "",
    "Made by npm run placeholder:create:",
    "  export/   the real npm run study:export, run on 54 made-up respondents (50 complete: 35 BSIT Graduating Students",
    "            and 15 BSIT Fresh Graduates, the paper's minimum; plus 4 incomplete). Scores use the placeholder model,",
    "            built from the made-up job postings in docs/placeholder with npm run model:build -- --placeholder.",
    `  cards/    the real npm run study:cards with seed ${CARDS_SEED}: the 30 profiles, codes P01 to P30, the key file,`,
    "            the system's scores and the selection log.",
    "  experts/  expert-panel.csv: six made-up field experts (Questionnaire B, Section 1 screening; no names).",
    "            expert-ratings.csv: their 1-to-5 readiness ratings (one grading row per profile and expert, Appendix F §3),",
    "            assigned as in the Appendix F §5 table for six experts: blocks of 5 profiles, expert e rates blocks",
    "            e, e + 1 and e + 2, so every profile has exactly three ratings (90 in total).",
    "",
    "The made-up experts read only the cards (self-ratings and grades), as Questionnaire B requires. Their ratings are",
    "the card's average competency level per pathway, plus a small personal leniency and random noise. That is close",
    "to how the system scores, so they agree with it more than real experts may. They say nothing about real results.",
    "",
    unmixed.length
      ? `Block check (Appendix F §1.5): ${unmixed.join(", ")} contain(s) only one group. In the study, the code order would be drawn again.`
      : "Block check (Appendix F §1.5): every block of the six-expert plan contains both groups.",
    "",
    "To see these respondents in the system: npm run placeholder:start, then open http://localhost:3001.",
    "To remove all placeholder data: npm run placeholder:remove.",
    "",
  ].join("\r\n");
  writeFileSync(path.join(OUT, "README.txt"), text);
}

// ───────────────────────────── start / remove ─────────────────────────────

async function start() {
  await guard();
  if (!existsSync(path.join(ROOT, ".next", "BUILD_ID"))) fail("Build the system first: npm run build");
  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  try {
    const db = await getDb();
    const n = await repo.countRows(db);
    await db.close();
    if (n.accounts === 0) throw new Error("empty");
  } catch {
    fail("There are no placeholder data yet. Run npm run placeholder:create first.");
  }
  const { PLACEHOLDER_PASSWORD } = await import("@/lib/study/settings");
  console.log(`Placeholder data at http://localhost:${PORT} (this computer only). The study's own app is unaffected.`);
  console.log(`Sign in as respondent01@placeholder.invalid to respondent54@placeholder.invalid, password ${PLACEHOLDER_PASSWORD}. Stop with Ctrl+C.\n`);
  const next = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [next, "start", "-H", "127.0.0.1", "-p", PORT], {
    env: { ...process.env, PLACEHOLDER_MODE: "on", STUDY_PHASE: "main" },
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}

async function remove() {
  const database = await guard();
  const dropped = await dropDatabase(database);
  rmSync(OUT, { recursive: true, force: true });
  console.log(`${dropped ? `Deleted the database ${database}` : `No database ${database} was found`}, and exports/placeholder/.`);
  console.log("The study's own database and files were not touched.");
}

const command = process.argv[2];
const run = command === "create" ? create : command === "start" ? start : command === "remove" ? remove : null;
if (!run) fail("Usage: npm run placeholder:create | placeholder:start | placeholder:remove");
run().catch((e) => fail(e instanceof Error ? e.message : String(e)));
