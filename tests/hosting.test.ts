/** Settings for the hosted system: Azure SQL Database and Neon connections, ENV_FILE. */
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

test("Neon connections check the certificate; sslmode in the URL does not decide", async () => {
  const { pgSslMode, withoutSslMode, isNeonHost } = await import("@/lib/db/postgres");
  const neon = "postgresql://growtern_app:x@ep-a-b-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require";
  assert.equal(isNeonHost("ep-a-b-pooler.ap-southeast-1.aws.neon.tech"), true);
  assert.equal(isNeonHost("neon.tech.evil.example"), false);
  assert.equal(pgSslMode(neon, env({})), "verify");
  assert.equal(pgSslMode("postgres://u:p@db.example.com/x", env({})), "require");
  assert.equal(pgSslMode("postgres://u:p@127.0.0.1:5432/x", env({})), "disable");
  assert.equal(pgSslMode(neon, env({ PGSSL: "disable" })), "disable");
  assert.equal(pgSslMode("postgres://u:p@db.example.com/x", env({ PGSSL: "verify-full" })), "verify");
  assert.doesNotMatch(withoutSslMode(neon), /sslmode/);
  assert.match(withoutSslMode(neon), /^postgresql:\/\/growtern_app:x@ep-a-b-pooler/);
});

test("deploy:env accepts only a Neon owner connection string", async () => {
  const { parseNeonUrl } = await import("../scripts/lib/neon");
  const ok = parseNeonUrl("psql 'postgresql://neondb_owner:npg_x@ep-a-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require'");
  assert.equal(ok.hostname, "ep-a-pooler.ap-southeast-1.aws.neon.tech");
  assert.throws(() => parseNeonUrl("postgresql://u:p@db.example.com/x"), /not a Neon host/);
  assert.throws(() => parseNeonUrl("postgresql://neondb_owner@ep-a.neon.tech/neondb"), /no user name or password/);
  assert.throws(() => parseNeonUrl("postgresql://growtern_app:p@ep-a.neon.tech/neondb"), /owner/);
  assert.throws(() => parseNeonUrl("hello"), /not a connection string/);
});
