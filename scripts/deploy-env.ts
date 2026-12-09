/**
 * npm run deploy:env -- --server <azure-sql-server-name> [--database growtern] [--admin <admin-login>]
 *
 * Prepares the settings for the hosted system (Vercel + Azure SQL Database):
 *   .env.azure   everything, including the Azure SQL administrator. Used from this computer by
 *                `ENV_FILE=.env.azure npm run db:setup` (and the researcher tools). Never upload it.
 *   .env.vercel  only what the website needs (no administrator). Paste its contents into
 *                Vercel → Project → Settings → Environment Variables (the "Import .env" box).
 *
 * A new data encryption key and app password are generated the first time. Values already in
 * .env.azure are never changed, so running it again cannot replace the key by accident.
 * Both files are in .gitignore and are written readable by this user only.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fail, parseArgs, parseEnv } from "./lib/env";
import { appPassword, setEnvValue } from "./lib/env-file";

const { values } = parseArgs(["server", "database", "admin"]);
const root = process.cwd();
const azurePath = path.join(root, ".env.azure");
const vercelPath = path.join(root, ".env.vercel");

const existing = existsSync(azurePath) ? parseEnv(readFileSync(azurePath, "utf8")) : {};
const server = values.server?.replace(/\.database\.windows\.net$/i, "") ?? existing.MSSQL_HOST?.replace(/\.database\.windows\.net$/i, "");
if (!server) fail("Give the Azure SQL server name: npm run deploy:env -- --server growtern-sql");
if (!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(server)) fail(`"${server}" is not an Azure SQL server name (lowercase letters, digits and hyphens).`);

const wanted: Record<string, string> = {
  DB_PROVIDER: "mssql",
  MSSQL_HOST: `${server}.database.windows.net`,
  MSSQL_PORT: "1433",
  MSSQL_DATABASE: values.database ?? existing.MSSQL_DATABASE ?? "growtern",
  MSSQL_USER: existing.MSSQL_USER || "growtern_app",
  MSSQL_PASSWORD: existing.MSSQL_PASSWORD || appPassword(),
  MSSQL_ENCRYPT: "yes",
  MSSQL_TRUST_SERVER_CERTIFICATE: "no",
  MSSQL_POOL_MAX: existing.MSSQL_POOL_MAX || "3",
  DATA_ENCRYPTION_KEY: existing.DATA_ENCRYPTION_KEY || randomBytes(32).toString("base64"),
  STUDY_MODE: existing.STUDY_MODE || "on",
  STUDY_PHASE: existing.STUDY_PHASE || "pilot",
  WITHDRAWAL_OPEN: existing.WITHDRAWAL_OPEN || "yes",
  COOKIE_SECURE: "yes",
};
const adminOnly: Record<string, string> = {
  MSSQL_ADMIN_USER: values.admin ?? existing.MSSQL_ADMIN_USER ?? "",
  MSSQL_ADMIN_PASSWORD: existing.MSSQL_ADMIN_PASSWORD ?? "",
};

function write(file: string, header: string, entries: Record<string, string>) {
  let text = header;
  for (const [k, v] of Object.entries(entries)) text = setEnvValue(text, k, v);
  writeFileSync(file, text, { encoding: "utf8", mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    /* Windows */
  }
}

write(
  azurePath,
  "# Hosted GrowTern (Azure SQL Database). Used only from this computer: ENV_FILE=.env.azure npm run db:setup\n# Never commit or upload this file. Keep DATA_ENCRYPTION_KEY in a password manager too.\n",
  { ...wanted, ...adminOnly },
);
write(vercelPath, "# Paste into Vercel → Settings → Environment Variables (Production). Then delete this file.\n", wanted);

console.log(`Wrote .env.azure and .env.vercel for ${wanted.MSSQL_HOST} / ${wanted.MSSQL_DATABASE}.`);
console.log("\nNext:");
if (!adminOnly.MSSQL_ADMIN_USER || !adminOnly.MSSQL_ADMIN_PASSWORD) {
  console.log("  1. Open .env.azure and fill in MSSQL_ADMIN_USER and MSSQL_ADMIN_PASSWORD (the Azure SQL server admin).");
  console.log("  2. ENV_FILE=.env.azure npm run db:setup");
} else {
  console.log("  1. ENV_FILE=.env.azure npm run db:setup");
}
console.log("  Then paste .env.vercel into Vercel and deploy (docs/DEPLOY_VERCEL_AZURE.md).");
console.log("\nKeep a copy of DATA_ENCRYPTION_KEY in a safe place. Without it the stored answers cannot be read.");
