/**
 * npm run study:check
 *
 * Pre-flight check before the pilot test or the main data collection: settings, the
 * weight model, the learning resources and the database. Exits with code 1 when something
 * blocks the current STUDY_PHASE.
 */
import { loadEnv } from "./lib/env";

loadEnv();

type Level = "ok" | "warn" | "block";
const lines: { level: Level; text: string }[] = [];
const add = (level: Level, text: string) => lines.push({ level, text });

async function main() {
  const { placeholderMode, studyMode, studyPhase, withdrawalOpen } = await import("@/lib/study/settings");
  const { studyModel, modelChecksum } = await import("@/data/study/model");
  const { learningResources } = await import("@/data/study/resources");
  const { COMPETENCY_CODES } = await import("@/data/study/pathways");
  const { dataKey } = await import("@/lib/security/crypto");
  const { CR_LIMIT } = await import("@/lib/study/ahp");

  const phase = studyPhase();
  console.log(`GrowTern study check, phase: ${phase.toUpperCase()}\n`);
  if (placeholderMode()) add("warn", "PLACEHOLDER MODE: the placeholder database and the model from made-up postings. Nothing here is study data.");

  // Settings
  try {
    dataKey();
    add("ok", "DATA_ENCRYPTION_KEY is set (32 bytes).");
  } catch (e) {
    add("block", (e as Error).message);
  }
  add(studyMode() ? "ok" : "warn", studyMode() ? "STUDY_MODE=on: the Experts page is hidden." : "STUDY_MODE=off: the Experts page and consultation requests are visible.");
  add("ok", `WITHDRAWAL_OPEN=${withdrawalOpen() ? "yes (respondents can withdraw)" : "no (data analysis has started)"}.`);
  const cookie = (process.env.COOKIE_SECURE ?? "auto").toLowerCase();
  add(cookie === "no" ? "warn" : "ok", `COOKIE_SECURE=${cookie}${cookie === "no" ? ": session cookies are never marked Secure" : ""}.`);

  // Weight model
  add("ok", `Model ${studyModel.version} (${studyModel.kind}), checksum ${modelChecksum.slice(0, 12)}…`);
  if (studyModel.kind === "provisional") {
    add(phase === "main" ? "block" : "warn", "The model is PROVISIONAL (equal weights, required level 3). Build the final model with `npm run model:build` before the main collection.");
  } else if (studyModel.kind === "placeholder") {
    add(phase === "main" && !placeholderMode() ? "block" : "warn", "The model is a PLACEHOLDER built from made-up postings. The study needs the final model from `npm run model:build`.");
  } else {
    for (const p of studyModel.pathways) {
      if (p.cr > CR_LIMIT) add("warn", `${p.id}: CR = ${p.cr.toFixed(3)} is above 0.10 (kept and reported, as the paper states).`);
      if ((p.postings ?? 0) < 30) add("warn", `${p.id}: ${p.postings ?? 0} postings (the paper asks for at least 30 per pathway).`);
    }
  }

  // Resources (Chapter 3, 3.5 Phase 1 Step 4)
  const unchecked = learningResources.filter((r) => !r.checkedOn);
  if (unchecked.length) {
    add(phase === "main" ? "block" : "warn", `${unchecked.length} of ${learningResources.length} learning resources have no check date (checkedOn) in src/data/study/resources.ts.`);
  } else {
    add("ok", `All ${learningResources.length} learning resources have a check date.`);
  }
  for (const code of COMPETENCY_CODES) {
    const n = learningResources.filter((r) => r.competency === code).length;
    if (n < 2 || n > 3) add("warn", `${code} has ${n} resources (the paper asks for 2 to 3).`);
  }

  // Database
  try {
    const { getDb, dbProvider } = await import("@/lib/db");
    const repo = await import("@/lib/db/repo");
    const db = await getDb();
    const counts = await repo.countRows(db);
    add("ok", `Database (${dbProvider()}) reachable: ${counts.accounts} accounts, ${counts.responses} responses.`);
    const rows = await repo.listResponses(db);
    const by = (ph: string, st?: string) => rows.filter((r) => r.phase === ph && (!st || r.status === st)).length;
    add("ok", `Pilot responses: ${by("pilot")} (${by("pilot", "completed")} completed). Main responses: ${by("main")} (${by("main", "completed")} completed).`);
    if (phase === "main" && by("pilot") > 0) add("warn", "Pilot responses are still stored. Delete them with `npm run study:purge -- --pilot` before the main collection.");
    const used = await repo.mainPhaseChecksums(db);
    if (used.some((c) => c !== modelChecksum)) add("block", "Main-phase responses were scored with a different model than the one installed now.");
    await db.close();
  } catch (e) {
    add("block", `Database: ${(e as Error).message}`);
  }

  const icon = { ok: "✓", warn: "!", block: "✗" };
  for (const l of lines) console.log(`${icon[l.level]} ${l.text}`);
  const blocks = lines.filter((l) => l.level === "block").length;
  console.log(blocks ? `\n${blocks} problem(s) block the ${phase} phase.` : `\nNothing blocks the ${phase} phase.`);
  process.exit(blocks ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
