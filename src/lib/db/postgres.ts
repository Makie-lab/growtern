import { toPositional, UniqueViolationError, type Row, type SqlClient, type SqlExecutor, type SqlParams } from "./client";

/**
 * PostgreSQL adapter (Supabase when hosted).
 *
 *   DATABASE_URL   the Supabase connection string (server side only, never sent to browsers)
 *   PGSSL          "require" (default for a non-local host) or "disable"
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

export async function createPostgresClient(connectionString = process.env.DATABASE_URL ?? ""): Promise<SqlClient> {
  if (!connectionString) throw new Error("DATABASE_URL is not set");
  const { Pool } = await import("pg");
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString);
  const ssl = (process.env.PGSSL ?? (local ? "disable" : "require")) === "disable" ? false : { rejectUnauthorized: false };
  const pool = new Pool({ connectionString, ssl, max: 5 });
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
