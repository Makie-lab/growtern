import sql from "mssql";
import { PLACEHOLDER_DATABASE, placeholderMode } from "@/lib/study/settings";
import { UniqueViolationError, type Row, type SqlClient, type SqlExecutor, type SqlParams } from "./client";

/**
 * Microsoft SQL Server adapter (package `mssql`, driver `tedious`).
 *
 *   MSSQL_HOST (127.0.0.1)   MSSQL_PORT (1433)   MSSQL_DATABASE (growtern)
 *   MSSQL_USER (growtern_app)   MSSQL_PASSWORD
 *   MSSQL_ENCRYPT (yes)   MSSQL_TRUST_SERVER_CERTIFICATE (yes for a local server with its own certificate)
 *   MSSQL_POOL_MAX (10; use 3 on Vercel, where every running function instance keeps its own pool)
 * Azure SQL Database (host *.database.windows.net) always gets a verified encrypted connection.
 * In placeholder mode (PLACEHOLDER_MODE=on) the database is always growtern_placeholder,
 * whatever MSSQL_DATABASE says, so made-up data never reach the study's database.
 */
const flag = (v: string | undefined, fallback: boolean) =>
  v === undefined || v === "" ? fallback : ["1", "yes", "true", "on"].includes(v.toLowerCase());

export interface MssqlSettings {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  encrypt: boolean;
  trustServerCertificate: boolean;
  poolMax: number;
}

/** Azure SQL Database: no server-level logins for the app, and the certificate is always checked. */
export function isAzureSql(host: string): boolean {
  return /\.database\.(windows\.net|azure\.com|chinacloudapi\.cn|usgovcloudapi\.net)$/i.test(host);
}

export function mssqlSettingsFromEnv(env: NodeJS.ProcessEnv = process.env, admin = false): MssqlSettings {
  const host = env.MSSQL_HOST || "127.0.0.1";
  const azure = isAzureSql(host);
  const poolMax = Number(env.MSSQL_POOL_MAX || 10);
  return {
    host,
    port: Number(env.MSSQL_PORT || 1433),
    database: placeholderMode(env) ? PLACEHOLDER_DATABASE : env.MSSQL_DATABASE || "growtern",
    user: admin ? env.MSSQL_ADMIN_USER || "sa" : env.MSSQL_USER || "growtern_app",
    password: (admin ? env.MSSQL_ADMIN_PASSWORD : env.MSSQL_PASSWORD) || "",
    encrypt: azure || flag(env.MSSQL_ENCRYPT, true),
    trustServerCertificate: azure ? false : flag(env.MSSQL_TRUST_SERVER_CERTIFICATE, true),
    poolMax: Number.isInteger(poolMax) && poolMax > 0 ? poolMax : 10,
  };
}

function bind(request: sql.Request, params: SqlParams) {
  for (const [name, value] of Object.entries(params)) {
    if (value === null) request.input(name, sql.NVarChar(4000), null);
    else if (value instanceof Date) request.input(name, sql.DateTime2(3), value);
    else if (typeof value === "boolean") request.input(name, sql.Bit, value);
    else if (typeof value === "number") request.input(name, Number.isInteger(value) ? sql.Int : sql.Float, value);
    else request.input(name, value.length > 4000 ? sql.NVarChar(sql.MAX) : sql.NVarChar(4000), value);
  }
}

function normalizeError(e: unknown): never {
  const number = (e as { number?: number }).number;
  if (number === 2627 || number === 2601) throw new UniqueViolationError((e as Error).message);
  throw e;
}

function executor(newRequest: () => sql.Request): SqlExecutor {
  return {
    async query<T extends Row = Row>(text: string, params: SqlParams = {}) {
      const request = newRequest();
      bind(request, params);
      try {
        const result = await request.query(text);
        return (result.recordset ?? []) as unknown as T[];
      } catch (e) {
        normalizeError(e);
      }
    },
    async execute(text: string, params: SqlParams = {}) {
      const request = newRequest();
      bind(request, params);
      try {
        const result = await request.query(text);
        return result.rowsAffected.reduce((a, b) => a + b, 0);
      } catch (e) {
        normalizeError(e);
      }
    },
  };
}

export async function createMssqlClient(settings: MssqlSettings = mssqlSettingsFromEnv()): Promise<SqlClient> {
  const pool = new sql.ConnectionPool({
    server: settings.host,
    port: settings.port,
    database: settings.database,
    user: settings.user,
    password: settings.password,
    options: { encrypt: settings.encrypt, trustServerCertificate: settings.trustServerCertificate, useUTC: true },
    pool: { max: settings.poolMax, min: 0, idleTimeoutMillis: 30_000 },
    // A paused Azure SQL serverless database takes up to a minute to resume on the first connection.
    connectionTimeout: 30_000,
    requestTimeout: 30_000,
  });
  await pool.connect();
  const base = executor(() => pool.request());
  return {
    dialect: "mssql",
    ...base,
    async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>) {
      const tx = new sql.Transaction(pool);
      await tx.begin(sql.ISOLATION_LEVEL.READ_COMMITTED);
      try {
        const result = await fn(executor(() => new sql.Request(tx)));
        await tx.commit();
        return result;
      } catch (e) {
        try {
          await tx.rollback();
        } catch {
          /* the transaction may already be closed */
        }
        throw e;
      }
    },
    async close() {
      await pool.close();
    },
  };
}
