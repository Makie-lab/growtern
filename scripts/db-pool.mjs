// Shared connection for the command-line scripts (same DB_* variables as the app).
import sql from "mssql";
const env = (k, d) => (process.env[k] === undefined || process.env[k] === "" ? d : process.env[k]);
const flag = (k, d) => ["1", "yes", "true", "on"].includes(String(env(k, d)).toLowerCase());
export async function connect({ admin = false } = {}) {
  return new sql.ConnectionPool({
    server: env("DB_HOST", "127.0.0.1"), port: Number(env("DB_PORT", 1433)), database: env("DB_NAME", "careerpath"),
    user: admin ? env("DB_ADMIN_USER", "sa") : env("DB_USER", "careerpath_app"),
    password: admin ? env("DB_ADMIN_PASSWORD", "") : env("DB_PASSWORD", ""),
    options: { encrypt: flag("DB_ENCRYPT", "yes"), trustServerCertificate: flag("DB_TRUST_CERT", "no") },
    connectionTimeout: 30_000, requestTimeout: 120_000,
  }).connect();
}
export { sql };
