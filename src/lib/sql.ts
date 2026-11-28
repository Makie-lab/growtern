/**
 * Microsoft SQL access for the server side of the app (route handlers, server
 * components). Never import this from a client component.
 *
 * The app signs in as DB_USER (careerpath_app), which may only EXECUTE the
 * stored procedures and SELECT from the views of schema `careerpath`
 * (database/sqlserver/10_security.sql). Every write is a procedure call; every
 * read is a view.
 *
 *   DB_HOST, DB_PORT (1433), DB_NAME (careerpath), DB_USER, DB_PASSWORD
 *   DB_ENCRYPT=yes  TLS (default). DB_TRUST_CERT=yes only for a local container.
 */
import sql from "mssql";

type Value = string | number | boolean | null | undefined | Date;

const flag = (v: string | undefined, d: boolean) => (v === undefined || v === "" ? d : ["1", "yes", "true", "on"].includes(v.toLowerCase()));

function config(admin = false): sql.config {
  return {
    server: process.env.DB_HOST ?? "127.0.0.1",
    port: Number(process.env.DB_PORT ?? 1433),
    database: process.env.DB_NAME ?? "careerpath",
    user: admin ? process.env.DB_ADMIN_USER ?? "sa" : process.env.DB_USER ?? "careerpath_app",
    password: admin ? process.env.DB_ADMIN_PASSWORD ?? "" : process.env.DB_PASSWORD ?? "",
    options: {
      encrypt: flag(process.env.DB_ENCRYPT, true),
      trustServerCertificate: flag(process.env.DB_TRUST_CERT, false),
    },
    pool: { max: 10, min: 0, idleTimeoutMillis: 30_000 },
    connectionTimeout: 20_000,
    requestTimeout: 120_000,
  };
}

// One pool per server process (kept on globalThis so hot reload does not open new ones).
const g = globalThis as unknown as { __careerpathPool?: Promise<sql.ConnectionPool> };

async function connect(): Promise<sql.ConnectionPool> {
  // The Azure SQL free tier pauses after an idle hour; the first login wakes it up and is
  // refused (error 40613) until it is online (up to a minute). Retry before failing.
  const retries = Number(process.env.DB_CONNECT_RETRIES ?? 6);
  for (let attempt = 0; ; attempt++) {
    try {
      return await new sql.ConnectionPool(config()).connect();
    } catch (e) {
      const msg = String((e as Error).message);
      if (attempt >= retries || !/40613|not currently available|timeout|ETIMEOUT|ESOCKET/i.test(msg)) throw e;
      await new Promise((r) => setTimeout(r, 10_000));
    }
  }
}

export async function pool(): Promise<sql.ConnectionPool> {
  if (!g.__careerpathPool) {
    g.__careerpathPool = connect().catch((e) => {
      g.__careerpathPool = undefined;
      throw e;
    });
  }
  return g.__careerpathPool;
}

function bind(req: sql.Request, params: Value[]) {
  params.forEach((v, i) => {
    if (v === undefined || v === null) req.input(`p${i}`, sql.NVarChar, null);
    else if (typeof v === "boolean") req.input(`p${i}`, sql.Bit, v);
    else if (typeof v === "number") req.input(`p${i}`, Number.isInteger(v) ? sql.Int : sql.Float, v);
    else if (v instanceof Date) req.input(`p${i}`, sql.DateTime2, v);
    else req.input(`p${i}`, sql.NVarChar(sql.MAX), v);
  });
}

/** SELECT from a view. Write the SQL with @p0, @p1, … placeholders. */
export async function q<T = Record<string, unknown>>(text: string, params: Value[] = []): Promise<T[]> {
  const req = (await pool()).request();
  bind(req, params);
  const res = await req.query(text);
  return res.recordset as T[];
}

export async function q1<T = Record<string, unknown>>(text: string, params: Value[] = []): Promise<T | null> {
  return (await q<T>(text, params))[0] ?? null;
}

/**
 * Run a stored procedure with positional arguments. Pass null for the OUTPUT argument; the
 * procedure's last result row is returned (e.g. { p_account_id: 12 }).
 */
export async function call<T = Record<string, unknown>>(procedure: string, args: Value[] = []): Promise<T | null> {
  if (!/^sp_[a-z_0-9]+$/.test(procedure)) throw new Error("Invalid procedure name");
  const req = (await pool()).request();
  bind(req, args);
  const holders = args.map((_, i) => `@p${i}`).join(", ");
  const res = await req.query(`EXEC careerpath.${procedure} ${holders}`);
  const sets = (res.recordsets as unknown as T[][]) ?? [];
  for (let i = sets.length - 1; i >= 0; i--) {
    if (sets[i]?.length) return sets[i][sets[i].length - 1];
  }
  return null;
}

/** The short message raised by a procedure (THROW) or a constraint, for showing to the user. */
export function dbMessage(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/conflicted with the (CHECK|FOREIGN KEY|UNIQUE)|duplicate key|Violation of/i.test(msg)) {
    return `The value was rejected by a database rule: ${msg}`;
  }
  return msg;
}

/** True for errors raised on purpose by a procedure (THROW 50000+) or a constraint: safe to show. */
export function isUserError(e: unknown): boolean {
  const n = (e as { number?: number })?.number ?? 0;
  return n >= 50000 || [547, 2601, 2627].includes(n);
}

export { sql };
