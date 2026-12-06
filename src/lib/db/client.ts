/**
 * One small interface over the two databases: Microsoft SQL Server (local) and
 * PostgreSQL (Supabase when hosted). Statements are written once, in plain SQL that both
 * engines accept, with named parameters `@name`. Every value is passed as a bound
 * parameter, never pasted into the SQL text.
 */
export type SqlValue = string | number | boolean | Date | null;
export type SqlParams = Record<string, SqlValue>;
export type Row = Record<string, unknown>;

export interface SqlExecutor {
  query<T extends Row = Row>(sql: string, params?: SqlParams): Promise<T[]>;
  /** Runs a statement and returns the number of rows it changed. */
  execute(sql: string, params?: SqlParams): Promise<number>;
}

export interface SqlClient extends SqlExecutor {
  readonly dialect: "mssql" | "postgres";
  transaction<T>(fn: (tx: SqlExecutor) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/** A unique constraint was violated (for example an e-mail that already has an account). */
export class UniqueViolationError extends Error {
  constructor(message = "Unique constraint violated") {
    super(message);
    this.name = "UniqueViolationError";
  }
}

/**
 * Checks by name, not with instanceof: the connection pool is shared on globalThis, so the
 * error can come from another route bundle's copy of this class (Next.js builds one per route).
 */
export function isUniqueViolation(e: unknown): boolean {
  return e instanceof Error && e.name === "UniqueViolationError";
}

/**
 * Replace @name placeholders with $1, $2, … for PostgreSQL. The same name reuses its number.
 * Text inside single-quoted string literals is left alone (for example LIKE '%_@_%').
 */
export function toPositional(sql: string, params: SqlParams = {}): { text: string; values: SqlValue[] } {
  const order: string[] = [];
  const text = sql.replace(/'(?:[^']|'')*'|@([A-Za-z_][A-Za-z0-9_]*)/g, (match: string, name: string | undefined) => {
    if (name === undefined) return match; // a string literal
    if (!(name in params)) throw new Error(`Missing SQL parameter @${name}`);
    let i = order.indexOf(name);
    if (i === -1) {
      order.push(name);
      i = order.length - 1;
    }
    return `$${i + 1}`;
  });
  return { text, values: order.map((n) => params[n]) };
}
