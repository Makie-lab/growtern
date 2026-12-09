/**
 * npm run db:setup [-- --supabase]
 *
 * SQL Server (DB_PROVIDER=mssql, the default): creates the database, the tables and the
 * app's least-privilege login, using the administrator login from .env.
 * PostgreSQL (DB_PROVIDER=postgres): creates the tables; with DATABASE_ADMIN_URL (Neon's owner)
 * as the owner, and the DATABASE_URL role gets read/write rights only. Add --supabase to also
 * turn on row-level security for Supabase. Safe to run again.
 */
import { loadEnv, parseArgs, fail } from "./lib/env";

loadEnv();
const { switches } = parseArgs([]);

async function main() {
  const { dbProvider, getDb } = await import("@/lib/db");
  const { setupMssql, setupPostgres } = await import("@/lib/db/setup");
  const { countRows } = await import("@/lib/db/repo");
  const provider = dbProvider();
  console.log(`Database: ${provider === "postgres" ? "PostgreSQL" : "Microsoft SQL Server"}\n`);
  if (provider === "postgres") {
    if (!process.env.DATABASE_URL) fail("DATABASE_URL is empty in .env.");
    await setupPostgres(process.env, switches.has("supabase"));
  } else {
    await setupMssql(process.env);
  }
  // Check the app's own connection (the login the website uses).
  const db = await getDb();
  const counts = await countRows(db);
  await db.close();
  console.log(`\nThe app can connect. Rows: ${JSON.stringify(counts)}`);
  console.log("Next: npm run build, then npm start (or npm run dev while testing).");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
