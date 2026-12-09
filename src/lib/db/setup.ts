/**
 * Database setup used by `npm run db:setup` and by the tests.
 *
 * SQL Server: connects as the administrator (MSSQL_ADMIN_USER, usually `sa`), creates the
 * database, runs database/mssql/001_schema.sql, and creates the app login (MSSQL_USER) with
 * only SELECT, INSERT, UPDATE and DELETE on schema `growtern` (no right to change tables).
 * Azure SQL Database (host *.database.windows.net): the database must already exist (create it
 * in the Azure portal, so its tier and cost are chosen there); the app gets a contained database
 * user with a password instead of a server login.
 *
 * PostgreSQL / Supabase: runs database/postgres/001_schema.sql with DATABASE_URL, and
 * 002_supabase_security.sql when `supabase` is true.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import sql from "mssql";
import type { SqlExecutor } from "./client";
import { isAzureSql, mssqlSettingsFromEnv } from "./mssql";

const ROOT = process.cwd();

export function readSqlFile(...parts: string[]): string {
  return readFileSync(path.join(ROOT, "database", ...parts), "utf8");
}

/** Split a T-SQL script into batches on lines that contain only GO. */
export function splitBatches(text: string): string[] {
  return text
    .split(/^\s*GO\s*$/im)
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
}

const SAFE_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;

export async function setupMssql(env: NodeJS.ProcessEnv = process.env, log: (m: string) => void = console.log) {
  const admin = mssqlSettingsFromEnv(env, true);
  const app = mssqlSettingsFromEnv(env, false);
  if (!SAFE_NAME.test(admin.database)) throw new Error("MSSQL_DATABASE may use only letters, digits and _");
  if (!SAFE_NAME.test(app.user)) throw new Error("MSSQL_USER may use only letters, digits and _");
  if (!admin.password) throw new Error("MSSQL_ADMIN_PASSWORD is empty (the administrator password, e.g. of sa)");

  const options = { encrypt: admin.encrypt, trustServerCertificate: admin.trustServerCertificate, useUTC: true };
  if (isAzureSql(admin.host)) return setupAzureSql(admin, app, options, log);
  const master = await new sql.ConnectionPool({ server: admin.host, port: admin.port, user: admin.user, password: admin.password, database: "master", options, connectionTimeout: 20_000 }).connect();
  try {
    const exists = await master.request().input("db", sql.NVarChar(128), admin.database).query("SELECT DB_ID(@db) AS id");
    if (exists.recordset[0].id === null) {
      await master.request().batch(`CREATE DATABASE [${admin.database}]`);
      log(`Created database ${admin.database}.`);
    } else {
      log(`Database ${admin.database} already exists.`);
    }
    if (app.user !== admin.user) {
      if (!app.password) throw new Error("MSSQL_PASSWORD is empty (the app login's password)");
      await master
        .request()
        .input("login", sql.NVarChar(128), app.user)
        .input("password", sql.NVarChar(128), app.password)
        .query(`
          DECLARE @stmt NVARCHAR(MAX);
          IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @login)
            SET @stmt = N'CREATE LOGIN ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@password, '''') + N', CHECK_POLICY = ON, DEFAULT_DATABASE = [${admin.database}]';
          ELSE
            SET @stmt = N'ALTER LOGIN ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@password, '''');
          EXEC sp_executesql @stmt;`);
      log(`App login ${app.user} is ready.`);
    }
  } finally {
    await master.close();
  }

  const db = await new sql.ConnectionPool({ server: admin.host, port: admin.port, user: admin.user, password: admin.password, database: admin.database, options, connectionTimeout: 20_000 }).connect();
  try {
    for (const batch of splitBatches(readSqlFile("mssql", "001_schema.sql"))) await db.request().batch(batch);
    log("Tables are ready (database/mssql/001_schema.sql).");
    if (app.user !== admin.user) {
      await db
        .request()
        .input("login", sql.NVarChar(128), app.user)
        .query(`
          DECLARE @stmt NVARCHAR(MAX);
          IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = @login)
          BEGIN
            SET @stmt = N'CREATE USER ' + QUOTENAME(@login) + N' FOR LOGIN ' + QUOTENAME(@login);
            EXEC sp_executesql @stmt;
          END;
          SET @stmt = N'GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::growtern TO ' + QUOTENAME(@login);
          EXEC sp_executesql @stmt;`);
      log(`${app.user} may read and write the study tables, and cannot change them.`);
    }
  } finally {
    await db.close();
  }
}

async function setupAzureSql(
  admin: ReturnType<typeof mssqlSettingsFromEnv>,
  app: ReturnType<typeof mssqlSettingsFromEnv>,
  options: { encrypt: boolean; trustServerCertificate: boolean; useUTC: boolean },
  log: (m: string) => void,
) {
  if (app.user === admin.user) throw new Error("On Azure SQL, MSSQL_USER must differ from MSSQL_ADMIN_USER: the website must not use the administrator.");
  if (!app.password) throw new Error("MSSQL_PASSWORD is empty (the app user's password)");
  let db: sql.ConnectionPool;
  try {
    db = await new sql.ConnectionPool({ server: admin.host, port: admin.port, user: admin.user, password: admin.password, database: admin.database, options, connectionTimeout: 60_000 }).connect();
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/Client with IP address/i.test(msg)) throw new Error(`The Azure SQL firewall blocks this computer. Add its IP address under Networking in the Azure portal. ${msg}`);
    if (/Cannot open database/i.test(msg)) throw new Error(`Database ${admin.database} was not found on ${admin.host}. Create it in the Azure portal first. ${msg}`);
    throw e;
  }
  try {
    log(`Azure SQL Database ${admin.database} on ${admin.host}.`);
    for (const batch of splitBatches(readSqlFile("mssql", "001_schema.sql"))) await db.request().batch(batch);
    log("Tables are ready (database/mssql/001_schema.sql).");
    await db
      .request()
      .input("login", sql.NVarChar(128), app.user)
      .input("password", sql.NVarChar(128), app.password)
      .query(`
        DECLARE @stmt NVARCHAR(MAX);
        IF NOT EXISTS (SELECT 1 FROM sys.database_principals WHERE name = @login)
          SET @stmt = N'CREATE USER ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@password, '''') + N', DEFAULT_SCHEMA = growtern';
        ELSE
          SET @stmt = N'ALTER USER ' + QUOTENAME(@login) + N' WITH PASSWORD = ' + QUOTENAME(@password, '''');
        EXEC sp_executesql @stmt;
        SET @stmt = N'GRANT SELECT, INSERT, UPDATE, DELETE ON SCHEMA::growtern TO ' + QUOTENAME(@login);
        EXEC sp_executesql @stmt;`);
    log(`App user ${app.user} (contained database user) may read and write the study tables, and cannot change them.`);
  } finally {
    await db.close();
  }
}

/** Run the PostgreSQL schema on an executor (statements separated by semicolons at line ends). */
export async function applyPostgresSchema(db: SqlExecutor, supabase = false) {
  const files = ["001_schema.sql", ...(supabase ? ["002_supabase_security.sql"] : [])];
  for (const file of files) {
    const text = readSqlFile("postgres", file).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const statement of text.split(/;\s*$/m).map((s) => s.trim()).filter(Boolean)) {
      await db.execute(statement);
    }
  }
}

export async function setupPostgres(env: NodeJS.ProcessEnv = process.env, supabase = false, log: (m: string) => void = console.log) {
  const { createPostgresClient } = await import("./postgres");
  const client = await createPostgresClient(env.DATABASE_URL);
  try {
    await applyPostgresSchema(client, supabase);
    log(`Tables are ready (database/postgres/001_schema.sql${supabase ? " and 002_supabase_security.sql" : ""}).`);
  } finally {
    await client.close();
  }
}
