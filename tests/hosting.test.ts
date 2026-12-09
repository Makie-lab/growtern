/** Settings for the hosted system: Azure SQL Database connections and ENV_FILE. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { isAzureSql, mssqlSettingsFromEnv } from "@/lib/db/mssql";
import { loadEnv } from "../scripts/lib/env";

const env = (vars: Record<string, string>) => vars as unknown as NodeJS.ProcessEnv;

test("Azure SQL hosts are recognized", () => {
  assert.equal(isAzureSql("growtern-sql.database.windows.net"), true);
  assert.equal(isAzureSql("GROWTERN-SQL.DATABASE.WINDOWS.NET"), true);
  assert.equal(isAzureSql("127.0.0.1"), false);
  assert.equal(isAzureSql("database.windows.net.evil.example"), false);
});

test("Azure SQL always gets an encrypted connection with a checked certificate", () => {
  const s = mssqlSettingsFromEnv(env({ MSSQL_HOST: "growtern-sql.database.windows.net", MSSQL_ENCRYPT: "no", MSSQL_TRUST_SERVER_CERTIFICATE: "yes", MSSQL_POOL_MAX: "3" }));
  assert.equal(s.encrypt, true);
  assert.equal(s.trustServerCertificate, false);
  assert.equal(s.poolMax, 3);
  const local = mssqlSettingsFromEnv(env({}));
  assert.equal(local.trustServerCertificate, true, "a local server keeps its own certificate");
  assert.equal(local.poolMax, 10);
  assert.equal(mssqlSettingsFromEnv(env({ MSSQL_POOL_MAX: "zero" })).poolMax, 10);
});

test("ENV_FILE loads only the named file", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "growtern-env-"));
  writeFileSync(path.join(dir, ".env"), "GT_TEST_LOCAL=local\nGT_TEST_BOTH=local\n");
  writeFileSync(path.join(dir, ".env.azure"), "GT_TEST_BOTH=azure\n");
  const saved = { ...process.env };
  try {
    process.env.ENV_FILE = ".env.azure";
    loadEnv(dir);
    assert.equal(process.env.GT_TEST_BOTH, "azure");
    assert.equal(process.env.GT_TEST_LOCAL, undefined);
    process.env.ENV_FILE = ".env.missing";
    assert.throws(() => loadEnv(dir), /was not found/);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});
