/**
 * One-off cut-over from the prototype JSON store (ADD §10.5): `npm run db:import-json [file]`.
 * With PGlite, stop the dev server first (one process per data directory).
 * Safe to re-run: records already in legacy_key_map are skipped.
 */
import path from "node:path";
import { getDb } from "@/server/db";
import { readLegacyFile } from "@/server/legacyJson";
import { importLegacy } from "@/server/migration";

async function main() {
  const file = path.resolve(process.argv[2] ?? path.join(process.cwd(), ".data", "growtern.json"));
  const db = await getDb();
  const data = await readLegacyFile(file);
  console.info(`[import] ${file}: ${data.profiles.length} profiles, ${data.attempts.length} attempts, ${data.expertRequests.length} requests`);
  const report = await importLegacy(db, data);
  console.info(JSON.stringify(report, null, 2));
  if (report.exceptions) console.info("[import] Held records are listed in /admin → Migration exceptions.");
  await db.close();
}

main().catch((err) => {
  console.error("[import] failed, nothing was written:", err instanceof Error ? err.message : err);
  process.exit(1);
});
