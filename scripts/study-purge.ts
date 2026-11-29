/**
 * npm run study:purge -- --pilot [--with-accounts] [--yes]
 *   Deletes the pilot-test responses before the main data collection (Phase 2, D2).
 *   --with-accounts also deletes the pilot testers' accounts.
 * npm run study:purge -- --all [--yes]
 *   End of the study (Appendix D, "How long the data are kept"): deletes every response and
 *   every account; sessions, links and requests go with them.
 * Without --yes, the command asks you to type a confirmation.
 */
import { createInterface } from "node:readline/promises";
import { fail, loadEnv, parseArgs } from "./lib/env";

loadEnv();
const { switches } = parseArgs([]);

async function confirm(phrase: string) {
  if (switches.has("yes")) return;
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(`This cannot be undone. Type ${phrase} to continue: `);
  rl.close();
  if (answer.trim() !== phrase) fail("Cancelled. Nothing was deleted.");
}

async function main() {
  const pilot = switches.has("pilot");
  const everything = switches.has("all");
  if (pilot === everything) fail("Choose one: --pilot or --all.");

  const { getDb } = await import("@/lib/db");
  const repo = await import("@/lib/db/repo");
  const db = await getDb();
  try {
    const before = await repo.countRows(db);
    if (pilot) {
      const responses = await repo.listResponses(db);
      const pilotIds = new Set(responses.filter((r) => r.phase === "pilot").map((r) => r.respondentId));
      const accounts = (await repo.listLinks(db)).filter((l) => pilotIds.has(l.respondentId)).map((l) => l.accountId);
      console.log(`Pilot responses: ${pilotIds.size}${switches.has("with-accounts") ? `; pilot testers' accounts: ${accounts.length}` : ""}.`);
      if (!pilotIds.size) return;
      await confirm("DELETE PILOT");
      await db.transaction(async (tx) => {
        await repo.deletePilotResponses(tx);
        if (switches.has("with-accounts")) for (const id of accounts) await repo.deleteAccountOnly(tx, id);
      });
    } else {
      console.log(`Stored now: ${before.accounts} accounts, ${before.responses} responses, ${before.sessions} sessions.`);
      await confirm("DELETE ALL");
      await db.transaction((tx) => repo.purgeEverything(tx));
      console.log("\nAlso delete, as Appendix D promises: the exports/ folder, any copies of key.csv and other");
      console.log("research files, database backups, and finally DATA_ENCRYPTION_KEY and its backup copies.");
    }
    const after = await repo.countRows(db);
    console.log(`Done. Now stored: ${after.accounts} accounts, ${after.responses} responses, ${after.sessions} sessions.`);
  } finally {
    await db.close();
  }
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
