/**
 * npm run test:mssql
 *
 * Runs the account, privacy and questionnaire tests against the SQL Server named in .env
 * (MSSQL_HOST, MSSQL_PORT and the administrator login MSSQL_ADMIN_USER / MSSQL_ADMIN_PASSWORD).
 * Each run creates a temporary database and drops it afterwards; the study database is not touched.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadEnv } from "./lib/env";

loadEnv();
const tsxCli = path.join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
const result = spawnSync(process.execPath, [tsxCli, "--tsconfig", "tsconfig.json", "--test", "--test-reporter=spec", "tests/flow.test.ts"], {
  stdio: "inherit",
  env: { ...process.env, TEST_MSSQL: "1" },
});
process.exit(result.status ?? 1);
