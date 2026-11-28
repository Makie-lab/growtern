#!/usr/bin/env node
/**
 * Installs the careerpath database on Microsoft SQL Server 2022, the Azure SQL Database
 * container, or Azure SQL Database (cloud):
 *   1. creates database DB_NAME if it does not exist (through master);
 *   2. turns on Transparent Data Encryption (encryption at rest);
 *   3. runs database/sqlserver/01 … 10 in order (and 90_demo_data.sql with --demo);
 *   4. creates the least-privilege web-app user DB_USER / DB_PASSWORD (careerpath_app_role).
 *
 * Runs as the admin login DB_ADMIN_USER / DB_ADMIN_PASSWORD. 01_schema.sql drops and recreates
 * schema "careerpath".
 *
 *   node scripts/db-install.mjs                  empty system, ready for real data
 *   node scripts/db-install.mjs --demo           with sample postings and synthetic respondents
 *   node scripts/db-install.mjs --if-missing     only when the schema does not exist yet
 *                                                (the app user and permissions are always refreshed)
 *   node scripts/db-install.mjs --no-create-db   the database already exists (Azure SQL portal)
 *   INSTALL_DEMO=yes has the same effect as --demo.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import sql from "mssql";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = new Set(process.argv.slice(2));
const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
const flag = (k, d) => ["1", "yes", "true", "on"].includes(String(env(k, d)).toLowerCase());

const demo = args.has("--demo") || flag("INSTALL_DEMO", "no");
const ifMissing = args.has("--if-missing");
const name = env("DB_NAME", "careerpath");
const appUser = env("DB_USER", "careerpath_app");
const appPass = env("DB_PASSWORD", "");
const admin = env("DB_ADMIN_USER", "sa");
for (const [k, v] of [["DB_NAME", name], ["DB_USER", appUser]]) {
  if (!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(v)) fail(`${k} may contain only letters, digits and underscores.`);
}

function fail(msg) {
  console.error(msg);
  process.exit(1);
}
const lit = (s) => `N'${String(s).replace(/'/g, "''")}'`;
const batches = (text) => text.split(/^\s*GO\s*$/im).filter((b) => b.trim() !== "");

async function open(database) {
  return new sql.ConnectionPool({
    server: env("DB_HOST", "127.0.0.1"),
    port: Number(env("DB_PORT", 1433)),
    database,
    user: admin,
    password: env("DB_ADMIN_PASSWORD", ""),
    options: { encrypt: flag("DB_ENCRYPT", "yes"), trustServerCertificate: flag("DB_TRUST_CERT", "no") },
    connectionTimeout: 30_000,
    requestTimeout: 600_000,
  }).connect();
}
const one = async (pool, text) => (await pool.request().query(text)).recordset[0];

async function runFile(pool, file) {
  const parts = batches(fs.readFileSync(file, "utf8"));
  for (let i = 0; i < parts.length; i++) {
    try {
      await pool.request().batch(parts[i]);
    } catch (e) {
      fail(`\nError in ${path.basename(file)}, batch ${i + 1}: ${e.message}`);
    }
  }
}

// Retry while a paused Azure SQL database wakes up, or a fresh container is still starting.
async function openWithRetry(database) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await open(database);
    } catch (e) {
      if (attempt >= 12) throw e;
      console.log(`Waiting for the database (${e.message.split("\n")[0]}) …`);
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
}

// ---------------------------------------------------------------- 1. database
if (!args.has("--no-create-db")) {
  const master = await openWithRetry("master");
  // sys.databases, not DB_ID(): on the Azure SQL engine DB_ID() only sees the current database.
  if ((await one(master, `SELECT COUNT(*) AS n FROM sys.databases WHERE name = ${lit(name)}`)).n === 0) {
    await master.request().batch(`CREATE DATABASE [${name}]`);
    console.log(`Database ${name} created.`);
  }
  await master.close();
}
const pool = await openWithRetry(name);
const engine = await one(pool, "SELECT CAST(SERVERPROPERTY('EngineEdition') AS INT) AS e, CAST(SERVERPROPERTY('Edition') AS NVARCHAR(128)) + ' ' + CAST(SERVERPROPERTY('ProductVersion') AS NVARCHAR(128)) AS v");
const azure = engine.e === 5; // Azure SQL Database (cloud, or the local Azure SQL Database container)
console.log(`Engine: ${engine.v}`);
const installed = (await one(pool, "SELECT CASE WHEN OBJECT_ID('careerpath.pathways') IS NULL THEN 0 ELSE 1 END AS ok")).ok === 1;
const runScripts = !(ifMissing && installed);

// ------------------------------------------------------- 2. encryption at rest
if (azure) {
  if (!(await one(pool, "SELECT CAST(is_encrypted AS INT) AS e FROM sys.databases WHERE database_id = DB_ID()")).e) {
    await pool.request().batch("ALTER DATABASE CURRENT SET ENCRYPTION ON");
  }
  console.log("Transparent Data Encryption: on (service-managed).");
} else if (!flag("SKIP_TDE", "no")) {
  const master = await open("master");
  if ((await one(master, "SELECT COUNT(*) AS n FROM sys.certificates WHERE name = 'careerpath_tde_cert'")).n === 0) {
    if ((await one(master, "SELECT COUNT(*) AS n FROM sys.symmetric_keys WHERE name = '##MS_DatabaseMasterKey##'")).n === 0) {
      await master.request().batch(`CREATE MASTER KEY ENCRYPTION BY PASSWORD = ${lit(`Mk!${crypto.randomBytes(16).toString("hex")}Aa9`)}`);
    }
    await master.request().batch("CREATE CERTIFICATE careerpath_tde_cert WITH SUBJECT = 'careerpath Transparent Data Encryption'");
    let backup = env("TDE_BACKUP_PASSWORD", "");
    if (!backup) {
      backup = `Tb!${crypto.randomBytes(12).toString("hex")}Zz7`;
      console.log(`TDE_BACKUP_PASSWORD was not set. Keep this password with the certificate backup: ${backup}`);
    }
    await master.request().batch(`BACKUP CERTIFICATE careerpath_tde_cert TO FILE = '/var/opt/mssql/data/careerpath_tde_cert.cer'
      WITH PRIVATE KEY (FILE = '/var/opt/mssql/data/careerpath_tde_cert.pvk', ENCRYPTION BY PASSWORD = ${lit(backup)})`);
    console.log("TDE certificate created and backed up to /var/opt/mssql/data/careerpath_tde_cert.cer/.pvk");
  }
  await master.close();
  if ((await one(pool, "SELECT COUNT(*) AS n FROM sys.dm_database_encryption_keys WHERE database_id = DB_ID()")).n === 0) {
    await pool.request().batch("CREATE DATABASE ENCRYPTION KEY WITH ALGORITHM = AES_256 ENCRYPTION BY SERVER CERTIFICATE careerpath_tde_cert");
  }
  if (!(await one(pool, "SELECT CAST(is_encrypted AS INT) AS e FROM sys.databases WHERE database_id = DB_ID()")).e) {
    await pool.request().batch(`ALTER DATABASE [${name}] SET ENCRYPTION ON`);
  }
  console.log("Transparent Data Encryption: on (AES-256, certificate careerpath_tde_cert).");
}

// ---------------------------------------------------------------- 3. scripts
const dir = path.join(root, "database/sqlserver");
if (runScripts) {
  const files = fs.readdirSync(dir).filter((f) => /^(0[1-9]|[1-8][0-9])_.*\.sql$/.test(f)).sort();
  if (demo) files.push("90_demo_data.sql");
  for (const f of files) {
    process.stdout.write(`Running ${f} … `);
    await runFile(pool, path.join(dir, f));
    console.log("ok");
  }
} else {
  process.stdout.write("Schema careerpath already installed; scripts skipped. Refreshing permissions … ");
  await runFile(pool, path.join(dir, "10_security.sql"));
  console.log("ok");
}

// ------------------------------------------------------- 4. web-app database user
if (appUser !== admin) {
  if (appPass.length < 12) fail(`DB_PASSWORD (password of ${appUser}) must have at least 12 characters.`);
  if (azure) {
    const exists = (await one(pool, `SELECT COUNT(*) AS n FROM sys.database_principals WHERE name = ${lit(appUser)}`)).n > 0;
    await pool.request().batch(`${exists ? "ALTER" : "CREATE"} USER [${appUser}] WITH PASSWORD = ${lit(appPass)}`);
  } else {
    const master = await open("master");
    const exists = (await one(master, `SELECT COUNT(*) AS n FROM sys.server_principals WHERE name = ${lit(appUser)}`)).n > 0;
    await master.request().batch(exists
      ? `ALTER LOGIN [${appUser}] WITH PASSWORD = ${lit(appPass)}`
      : `CREATE LOGIN [${appUser}] WITH PASSWORD = ${lit(appPass)}, DEFAULT_DATABASE = [${name}], CHECK_POLICY = ON`);
    await master.close();
    if ((await one(pool, `SELECT COUNT(*) AS n FROM sys.database_principals WHERE name = ${lit(appUser)}`)).n === 0) {
      await pool.request().batch(`CREATE USER [${appUser}] FOR LOGIN [${appUser}]`);
    }
  }
  await pool.request().batch(`ALTER ROLE careerpath_app_role ADD MEMBER [${appUser}]`);
  console.log(`Web-app user ${appUser}: EXECUTE procedures + SELECT views only (careerpath_app_role).`);
}
await pool.close();
if (runScripts) {
  console.log(demo ? "Demo data loaded. Researcher login: researcher@demo.local / Researcher!2026"
                   : 'Done. Create a researcher account with: node scripts/create-researcher.mjs you@example.com "Your Name"');
}
