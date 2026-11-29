/**
 * Test databases: an embedded PostgreSQL (PGlite) always, and SQL Server when
 * TEST_MSSQL=1 and the MSSQL_* variables point to a server (see tests/README.md).
 */
import { randomBytes } from "node:crypto";
import type { SqlClient } from "@/lib/db/client";
import { fromQueryable, type Queryable } from "@/lib/db/postgres";
import { applyPostgresSchema, setupMssql } from "@/lib/db/setup";
import { createMssqlClient, mssqlSettingsFromEnv } from "@/lib/db/mssql";

export async function pgliteClient(): Promise<SqlClient> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  const q: Queryable = {
    async query(text, values) {
      const r = await pg.query(text, values as unknown[]);
      return { rows: r.rows, affectedRows: r.affectedRows };
    },
  };
  const client = fromQueryable(q, async () => pg.close());
  await applyPostgresSchema(client);
  return client;
}

export const mssqlEnabled = process.env.TEST_MSSQL === "1";

/** A fresh SQL Server database for one test run (dropped by the caller with dropMssqlDatabase). */
export async function mssqlClient(): Promise<{ client: SqlClient; database: string }> {
  const database = `growtern_test_${randomBytes(4).toString("hex")}`;
  const env = { ...process.env, MSSQL_DATABASE: database, MSSQL_USER: "growtern_test_app", MSSQL_PASSWORD: `Tt!${randomBytes(9).toString("base64url")}9a` };
  await setupMssql(env, () => undefined);
  const client = await createMssqlClient(mssqlSettingsFromEnv(env, false));
  return { client, database };
}

export async function dropMssqlDatabase(database: string) {
  const sql = (await import("mssql")).default;
  const admin = mssqlSettingsFromEnv(process.env, true);
  const pool = await new sql.ConnectionPool({
    server: admin.host, port: admin.port, user: admin.user, password: admin.password, database: "master",
    options: { encrypt: admin.encrypt, trustServerCertificate: admin.trustServerCertificate },
  }).connect();
  try {
    await pool.request().batch(`ALTER DATABASE [${database}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${database}];`);
  } finally {
    await pool.close();
  }
}
