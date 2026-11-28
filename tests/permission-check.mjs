#!/usr/bin/env node
/**
 * Least-privilege check: connects as the web-app user (DB_USER) and confirms it can SELECT views
 * and EXECUTE procedures but cannot read or change any table; the database is encrypted at rest.
 *   node tests/permission-check.mjs
 */
import { connect } from "../scripts/db-pool.mjs";

const pool = await connect();
let fail = 0;
async function expect(label, shouldWork, sql) {
  let ok, msg;
  try { await pool.request().query(sql); ok = shouldWork; msg = "allowed"; }
  catch (e) { ok = !shouldWork; msg = `refused: ${e.message}`; }
  console.log(`${ok ? "PASS" : "FAIL"} ${label.padEnd(50)} ${msg}`);
  if (!ok) fail++;
}
const sec = (await pool.request().query("SELECT * FROM careerpath.vw_security_status")).recordset[0];
console.log(`Signed in as ${sec.database_user}; TDE at rest: ${sec.tde_encrypted_at_rest ? "on" : "off"}; TLS required: ${process.env.DB_ENCRYPT ?? "yes"}`);
await expect("SELECT from a view (vw_dd_summary)", true, "SELECT * FROM careerpath.vw_dd_summary");
await expect("EXECUTE a procedure (sp_session_gc)", true, "EXEC careerpath.sp_session_gc");
await expect("SELECT from a table (accounts)", false, "SELECT TOP 1 * FROM careerpath.accounts");
await expect("SELECT from a table (web_sessions)", false, "SELECT TOP 1 * FROM careerpath.web_sessions");
await expect("INSERT into a table (job_portals)", false, "INSERT INTO careerpath.job_portals (name) VALUES ('X')");
await expect("UPDATE a table (model_weights)", false, "UPDATE careerpath.model_weights SET ahp_weight = 0");
await expect("DELETE from a table (self_ratings)", false, "DELETE FROM careerpath.self_ratings");
await expect("DROP a table (audit_log)", false, "DROP TABLE careerpath.audit_log");
if (!sec.tde_encrypted_at_rest) { console.log("FAIL Database is encrypted at rest (TDE)"); fail++; } else console.log("PASS Database is encrypted at rest (TDE)");
await pool.close();
console.log(fail === 0 ? "ALL PERMISSION CHECKS PASSED" : `${fail} PERMISSION CHECK(S) FAILED`);
process.exit(fail ? 1 : 0);
