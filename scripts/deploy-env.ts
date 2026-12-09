/**
 * Prepares the settings for the hosted system. Two database choices:
 *
 *   npm run deploy:env -- --neon
 *     Neon PostgreSQL. Asks once for the connection string of the owner role (neondb_owner),
 *     copied from the Neon dashboard. Writes .env.neon.
 *
 *   npm run deploy:env -- --server <azure-sql-server-name> [--database growtern] [--admin <admin-login>]
 *     Azure SQL Database. Writes .env.azure.
 *
 * Both also write .env.vercel: only what the website needs (no owner or administrator). Paste
 * its contents into Vercel → Project → Settings → Environment Variables.
 * .env.neon / .env.azure hold the owner or administrator and stay on this computer; the
 * researcher tools use them with ENV_FILE=.env.neon (or .env.azure).
 *
 * A new data encryption key and app password are generated the first time. Values already in
 * the file are never changed, so running it again cannot replace the key by accident.
 * All files are in .gitignore and are written readable by this user only.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { fail, parseArgs, parseEnv } from "./lib/env";
import { appPassword, setEnvValue } from "./lib/env-file";
import { APP_ROLE, parseNeonUrl } from "./lib/neon";

const { values, switches } = parseArgs(["server", "database", "admin", "owner-url"]);
const root = process.cwd();
const vercelPath = path.join(root, ".env.vercel");

function read(file: string): Record<string, string> {
  return existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
}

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

/** Settings every hosted copy needs, whatever the database. */
function common(existing: Record<string, string>): Record<string, string> {
  return {
    DATA_ENCRYPTION_KEY: existing.DATA_ENCRYPTION_KEY || randomBytes(32).toString("base64"),
    STUDY_MODE: existing.STUDY_MODE || "on",
    STUDY_PHASE: existing.STUDY_PHASE || "pilot",
    WITHDRAWAL_OPEN: existing.WITHDRAWAL_OPEN || "yes",
    COOKIE_SECURE: "yes",
  };
}

function finish(file: string, setup: string) {
  console.log("\nNext:");
  console.log(`  1. ${setup}`);
  console.log("  2. Paste the contents of .env.vercel into Vercel → Settings → Environment Variables, then deploy.");
  console.log("\nKeep a copy of DATA_ENCRYPTION_KEY (in " + file + ") in a password manager. Without it the stored answers cannot be read.");
}

async function neon() {
  const file = path.join(root, ".env.neon");
  const existing = read(file);
  let ownerUrl = values["owner-url"] || existing.DATABASE_ADMIN_URL;
  if (!ownerUrl) {
    console.log("Neon dashboard → your project → Connect. Keep 'Connection pooling' on, click 'Show password',");
    console.log("copy the connection string (postgresql://neondb_owner:…@…-pooler….neon.tech/neondb?sslmode=require…) and paste it here.\n");
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    ownerUrl = (await rl.question("Neon connection string: ")).trim();
    rl.close();
  }
  let owner: URL;
  try {
    owner = parseNeonUrl(ownerUrl);
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e));
  }
  if (!owner.hostname.includes("-pooler.")) console.log("\nNote: this is not the pooled host (…-pooler…). It works, but on Vercel the pooled one is better; turn on 'Connection pooling' in Neon.");

  const app = new URL(owner.toString());
  const existingApp = existing.DATABASE_URL ? new URL(existing.DATABASE_URL) : null;
  app.username = APP_ROLE;
  app.password = existingApp && existingApp.hostname === owner.hostname ? decodeURIComponent(existingApp.password) : appPassword().replace(/!/g, "");
  app.searchParams.delete("channel_binding");
  app.searchParams.set("sslmode", "require");

  const site: Record<string, string> = {
    DB_PROVIDER: "postgres",
    DATABASE_URL: app.toString(),
    PGSSL: "verify",
    PG_POOL_MAX: existing.PG_POOL_MAX || "3",
    ...common(existing),
  };
  write(
    file,
    "# Hosted GrowTern (Neon PostgreSQL). Used only from this computer: ENV_FILE=.env.neon npm run db:setup\n# DATABASE_ADMIN_URL is the owner. Never commit or upload this file.\n",
    { ...site, DATABASE_ADMIN_URL: owner.toString() },
  );
  write(vercelPath, "# Paste into Vercel → Settings → Environment Variables (Production). Then delete this file.\n", site);
  console.log(`\nWrote .env.neon and .env.vercel for ${owner.hostname} / ${owner.pathname.slice(1)} (app role ${APP_ROLE}).`);
  finish(".env.neon", "ENV_FILE=.env.neon npm run db:setup   (creates the tables and the app role)");
}

function azure() {
  const file = path.join(root, ".env.azure");
  const existing = read(file);
  const server = values.server?.replace(/\.database\.windows\.net$/i, "") ?? existing.MSSQL_HOST?.replace(/\.database\.windows\.net$/i, "");
  if (!server) fail("Give the database: npm run deploy:env -- --neon   or   npm run deploy:env -- --server growtern-sql");
  if (!/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]$/.test(server)) fail(`"${server}" is not an Azure SQL server name (lowercase letters, digits and hyphens).`);
  const site: Record<string, string> = {
    DB_PROVIDER: "mssql",
    MSSQL_HOST: `${server}.database.windows.net`,
    MSSQL_PORT: "1433",
    MSSQL_DATABASE: values.database ?? existing.MSSQL_DATABASE ?? "growtern",
    MSSQL_USER: existing.MSSQL_USER || APP_ROLE,
    MSSQL_PASSWORD: existing.MSSQL_PASSWORD || appPassword(),
    MSSQL_ENCRYPT: "yes",
    MSSQL_TRUST_SERVER_CERTIFICATE: "no",
    MSSQL_POOL_MAX: existing.MSSQL_POOL_MAX || "3",
    ...common(existing),
  };
  const adminOnly = {
    MSSQL_ADMIN_USER: values.admin ?? existing.MSSQL_ADMIN_USER ?? "",
    MSSQL_ADMIN_PASSWORD: existing.MSSQL_ADMIN_PASSWORD ?? "",
  };
  write(
    file,
    "# Hosted GrowTern (Azure SQL Database). Used only from this computer: ENV_FILE=.env.azure npm run db:setup\n# Never commit or upload this file. Keep DATA_ENCRYPTION_KEY in a password manager too.\n",
    { ...site, ...adminOnly },
  );
  write(vercelPath, "# Paste into Vercel → Settings → Environment Variables (Production). Then delete this file.\n", site);
  console.log(`Wrote .env.azure and .env.vercel for ${site.MSSQL_HOST} / ${site.MSSQL_DATABASE}.`);
  finish(
    ".env.azure",
    adminOnly.MSSQL_ADMIN_USER && adminOnly.MSSQL_ADMIN_PASSWORD
      ? "ENV_FILE=.env.azure npm run db:setup"
      : "Fill in MSSQL_ADMIN_USER and MSSQL_ADMIN_PASSWORD in .env.azure, then: ENV_FILE=.env.azure npm run db:setup",
  );
}

if (switches.has("neon")) neon().catch((e) => fail(e instanceof Error ? e.message : String(e)));
else azure();
