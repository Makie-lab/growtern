/**
 * npm run setup:env
 *
 * Creates .env from .env.example (or completes an existing .env) with a new random data
 * encryption key and a random password for the app's SQL Server login. Values that are
 * already set are never changed, so the key cannot be overwritten by accident.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "./lib/env";

const root = process.cwd();
const envPath = path.join(root, ".env");
const examplePath = path.join(root, ".env.example");

/** A password that meets SQL Server's complexity policy and needs no quoting in .env. */
function appPassword() {
  return `Gt${randomBytes(18).toString("base64url")}a7!`;
}

const generated: Record<string, () => string> = {
  DATA_ENCRYPTION_KEY: () => randomBytes(32).toString("base64"),
  MSSQL_PASSWORD: appPassword,
};

const created = !existsSync(envPath);
let text = created ? readFileSync(examplePath, "utf8") : readFileSync(envPath, "utf8");
const current = parseEnv(text);
const filled: string[] = [];

for (const [key, make] of Object.entries(generated)) {
  if (current[key]) continue;
  const line = new RegExp(`^${key}=.*$`, "m");
  text = line.test(text) ? text.replace(line, `${key}=${make()}`) : `${text.replace(/\s*$/, "\n")}${key}=${make()}\n`;
  filled.push(key);
}

if (created || filled.length) {
  writeFileSync(envPath, text, { encoding: "utf8", mode: 0o600 });
  try {
    chmodSync(envPath, 0o600);
  } catch {
    /* Windows: file permissions are managed by the user account */
  }
}

console.log(created ? "Created .env from .env.example." : ".env already exists; only empty values were filled in.");
for (const key of filled) console.log(`  set ${key}`);
if (!filled.length && !created) console.log("  nothing to change");

const after = parseEnv(text);
console.log("\nNext steps:");
if ((after.DB_PROVIDER ?? "mssql") === "mssql" && !after.MSSQL_ADMIN_PASSWORD) {
  console.log("  1. Open .env and set MSSQL_ADMIN_PASSWORD to the SQL Server administrator (sa) password.");
  console.log("  2. Run: npm run db:setup");
} else {
  console.log("  1. Run: npm run db:setup");
}
console.log("\nKeep a copy of DATA_ENCRYPTION_KEY in a safe place (for example a password manager).");
console.log("Without it, the stored answers cannot be read. Never share it or commit .env to Git.");
