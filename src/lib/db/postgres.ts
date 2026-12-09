import { toPositional, UniqueViolationError, type Row, type SqlClient, type SqlExecutor, type SqlParams } from "./client";

/**
 * PostgreSQL adapter (Neon or Supabase when hosted).
 *
 *   DATABASE_URL   the connection string of the app's role (server side only, never sent to browsers)
 *   PGSSL          "verify" (TLS with a checked certificate; default for Neon), "require" (TLS
 *                  without the certificate check; default for other remote hosts), or "disable"
 *   PG_POOL_MAX    most connections per server process (5; 3 on Vercel)
 * An `sslmode` in the connection string is ignored: PGSSL decides, so the setting is in one place.
 *
 * `fromQueryable` also wraps any object with the same query shape (used by the tests,
 * which run the schema on an embedded PostgreSQL).
 */
export interface Queryable {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[]; rowCount?: number | null; affectedRows?: number }>;
}

function normalizeError(e: unknown): never {
  if ((e as { code?: string }).code === "23505") throw new UniqueViolationError((e as Error).message);
  throw e;
}

function executor(q: Queryable): SqlExecutor {
  return {
    async query<T extends Row = Row>(sql: string, params: SqlParams = {}) {
      const { text, values } = toPositional(sql, params);
      try {
        return (await q.query(text, values)).rows as T[];
      } catch (e) {
        normalizeError(e);
      }
    },
    async execute(sql: string, params: SqlParams = {}) {
      const { text, values } = toPositional(sql, params);
      try {
        const r = await q.query(text, values);
        return r.rowCount ?? r.affectedRows ?? 0;
      } catch (e) {
        normalizeError(e);
      }
    },
  };
}

/** Wrap a single-connection queryable (BEGIN/COMMIT run on the same connection). */
export function fromQueryable(q: Queryable, close: () => Promise<void> = async () => undefined): SqlClient {
  const base = executor(q);
  let chain: Promise<unknown> = Promise.resolve();
  return {
    dialect: "postgres",
    ...base,
    transaction<T>(fn: (tx: SqlExecutor) => Promise<T>) {
      // One connection: run transactions one after another.
      const run = chain.then(async () => {
        await q.query("BEGIN");
        try {
          const result = await fn(base);
          await q.query("COMMIT");
          return result;
        } catch (e) {
          await q.query("ROLLBACK").catch(() => undefined);
          throw e;
        }
      });
      chain = run.catch(() => undefined);
      return run;
    },
    close,
  };
}

/** Neon's hosts: <endpoint>[-pooler].<region>.<cloud>.neon.tech */
export function isNeonHost(host: string): boolean {
  return /(^|\.)neon\.tech$/i.test(host);
}

export type PgSslMode = "disable" | "require" | "verify";

/** The TLS mode for a connection string (see the header). */
export function pgSslMode(connectionString: string, env: NodeJS.ProcessEnv = process.env): PgSslMode {
  const setting = (env.PGSSL ?? "").toLowerCase();
  if (setting === "disable") return "disable";
  if (setting === "verify" || setting === "verify-full") return "verify";
  if (setting === "require") return "require";
  let host = "";
  try {
    host = new URL(connectionString).hostname;
  } catch {
    /* not a URL: treat as remote */
  }
  if (host === "localhost" || host === "127.0.0.1" || host === "::1") return "disable";
  return isNeonHost(host) ? "verify" : "require";
}

/** The connection string without sslmode, so that the `ssl` option below is the one that applies. */
export function withoutSslMode(connectionString: string): string {
  try {
    const url = new URL(connectionString);
    url.searchParams.delete("sslmode");
    return url.toString();
  } catch {
    return connectionString;
  }
}

export async function createPostgresClient(connectionString = process.env.DATABASE_URL ?? ""): Promise<SqlClient> {
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const { Pool } = await import("pg");
  const mode = pgSslMode(connectionString);
  const ssl = mode === "disable" ? false : { rejectUnauthorized: mode === "verify" };
  const poolMax = Number(process.env.PG_POOL_MAX || 5);
  const pool = new Pool({
    connectionString: withoutSslMode(connectionString),
    ssl,
    max: Number.isInteger(poolMax) && poolMax > 0 ? poolMax : 5,
    // A suspended Neon compute takes a few seconds to start on the first connection.
    connectionTimeoutMillis: 30_000,
    idleTimeoutMillis: 30_000,
  });
  const base = executor(pool as unknown as Queryable);
  return {
    dialect: "postgres",
    ...base,
    async transaction<T>(fn: (tx: SqlExecutor) => Promise<T>) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn(executor(client as unknown as Queryable));
        await client.query("COMMIT");
        return result;
      } catch (e) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw e;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}
