/**
 * Database client (ADD §5.2, ADR-02).
 *
 * - DATABASE_URL set   → a PostgreSQL server through `pg` (Docker Compose, managed hosts).
 * - DATABASE_URL unset → PGlite, the PostgreSQL engine compiled to WebAssembly, stored in
 *   `.data/pglite`. Same SQL, constraints, transactions and row locks; no install needed.
 *
 * Every module goes through `Queryable`, so business code never knows which engine runs.
 */
import { mkdir } from "node:fs/promises";
import path from "node:path";

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export interface Db extends Queryable {
  kind: "pglite" | "postgres";
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

export interface DbConfig {
  databaseUrl?: string;
  /** PGlite data directory; `memory://` for an in-memory database (tests). */
  dataDir?: string;
}

async function createPglite(dataDir: string): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const inMemory = dataDir === "memory://";
  // PGlite creates the data directory itself but not its parents (e.g. `.data/` on a fresh clone).
  if (!inMemory) await mkdir(path.dirname(dataDir), { recursive: true });
  const pg = await PGlite.create(inMemory ? undefined : dataDir);
  return {
    kind: "pglite",
    query: async <T>(sql: string, params: unknown[] = []) => {
      const res = await pg.query<T>(sql, params);
      return { rows: res.rows };
    },
    transaction: (fn) =>
      pg.transaction(async (tx) =>
        fn({
          query: async <T>(sql: string, params: unknown[] = []) => ({ rows: (await tx.query<T>(sql, params)).rows }),
        })
      ),
    close: () => pg.close(),
  };
}

async function createPostgres(url: string): Promise<Db> {
  const { Pool, types } = await import("pg");
  // NUMERIC → number and BIGINT → number, matching PGlite's behaviour for our value ranges.
  types.setTypeParser(1700, (v) => Number(v));
  types.setTypeParser(20, (v) => Number(v));
  const pool = new Pool({ connectionString: url, max: Number(process.env.DB_POOL_MAX ?? 10) });
  return {
    kind: "postgres",
    query: async <T>(sql: string, params: unknown[] = []) => {
      const res = await pool.query(sql, params);
      return { rows: res.rows as T[] };
    },
    transaction: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await fn({
          query: async <T>(sql: string, params: unknown[] = []) => ({ rows: (await client.query(sql, params)).rows as T[] }),
        });
        await client.query("COMMIT");
        return result;
      } catch (err) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw err;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

export async function createDb(config: DbConfig = {}): Promise<Db> {
  const url = config.databaseUrl ?? process.env.DATABASE_URL;
  if (url) return createPostgres(url);
  const dataDir = config.dataDir ?? process.env.PGLITE_DATA_DIR ?? path.join(process.cwd(), ".data", "pglite");
  return createPglite(dataDir);
}
