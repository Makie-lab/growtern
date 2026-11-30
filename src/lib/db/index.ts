import { placeholderMode } from "@/lib/study/settings";
import type { SqlClient } from "./client";

/**
 * The app's database connection, chosen in .env:
 *   DB_PROVIDER=mssql      Microsoft SQL Server (local runs; the default)
 *   DB_PROVIDER=postgres   PostgreSQL / Supabase (when hosted)
 * One connection pool per server process, kept on globalThis so hot reload does not open more.
 */
const g = globalThis as unknown as { __growternDb?: Promise<SqlClient>; __growternDbOverride?: SqlClient };

export function dbProvider(): "mssql" | "postgres" {
  return (process.env.DB_PROVIDER ?? "mssql").toLowerCase() === "postgres" ? "postgres" : "mssql";
}

export function getDb(): Promise<SqlClient> {
  if (g.__growternDbOverride) return Promise.resolve(g.__growternDbOverride);
  if (!g.__growternDb) {
    g.__growternDb = (async () => {
      if (dbProvider() === "postgres") {
        if (placeholderMode()) throw new Error("Placeholder data run on the local SQL Server only (DB_PROVIDER=mssql).");
        const { createPostgresClient } = await import("./postgres");
        return createPostgresClient();
      }
      const { createMssqlClient } = await import("./mssql");
      return createMssqlClient();
    })().catch((e) => {
      g.__growternDb = undefined;
      throw e;
    });
  }
  return g.__growternDb;
}

/** Tests only: use a given client instead of the one from .env. */
export function setDbForTests(client: SqlClient | undefined) {
  g.__growternDbOverride = client;
}
