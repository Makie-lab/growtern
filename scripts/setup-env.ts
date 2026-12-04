/**
 * npm run setup:env
 *
 * Creates .env from .env.example (or completes an existing .env) with a new random data
 * encryption key and a random password for the app's SQL Server login. Values that are
 * already set are never changed, so the key cannot be overwritten by accident.
 * `npm run setup:local` (1-Setup.cmd on Windows) does this and the rest of the setup.
 */
import { ensureEnvFile } from "./lib/env-file";

const { created, filled, values } = ensureEnvFile(process.cwd());

console.log(created ? "Created .env from .env.example." : ".env already exists; only empty values were filled in.");
for (const key of filled) console.log(`  set ${key}`);
if (!filled.length && !created) console.log("  nothing to change");

console.log("\nNext steps:");
if ((values.DB_PROVIDER ?? "mssql") === "mssql" && !values.MSSQL_ADMIN_PASSWORD) {
  console.log("  1. Open .env and set MSSQL_ADMIN_PASSWORD to the SQL Server administrator (sa) password.");
  console.log("  2. Run: npm run db:setup");
} else {
  console.log("  1. Run: npm run db:setup");
}
console.log("\nKeep a copy of DATA_ENCRYPTION_KEY in a safe place (for example a password manager).");
console.log("Without it, the stored answers cannot be read. Never share it or commit .env to Git.");
