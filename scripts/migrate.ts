/** Applies migrations and seeds reference data: `npm run db:migrate`. */
import { getDb } from "@/server/db";

async function main() {
  const db = await getDb(); // migrates + seeds on first use
  const rows = (await db.query<{ version: string }>("SELECT version FROM schema_migrations ORDER BY version")).rows;
  console.info(`[db] ${db.kind}: ${rows.map((r) => r.version).join(", ")}`);
  await db.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
