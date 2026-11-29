/**
 * npm run account:reset-password -- <e-mail>
 *
 * For a respondent who forgot the password (local runs; Phase 2, E12). Confirm the person's
 * identity outside the system first, for example in person or from the e-mail address on
 * the account. The command sets a random temporary password, signs the account out
 * everywhere and prints the temporary password once. Give it to the person privately and
 * ask them to change it in My account.
 */
import { randomBytes } from "node:crypto";
import { fail, loadEnv, parseArgs } from "./lib/env";

loadEnv();
const { rest } = parseArgs([]);

async function main() {
  const email = rest[0];
  if (!email) fail("Usage: npm run account:reset-password -- <e-mail>");
  const { getDb } = await import("@/lib/db");
  const { resetPassword } = await import("@/lib/auth/core");
  const temporary = `${randomBytes(9).toString("base64url")}-${randomBytes(3).toString("hex")}`;
  const db = await getDb();
  try {
    await resetPassword(db, email, temporary);
  } finally {
    await db.close();
  }
  console.log(`Password reset for ${email}. Every session of this account was signed out.`);
  console.log(`Temporary password: ${temporary}`);
  console.log("Give it to the person privately and ask them to change it in My account.");
}

main().catch((e) => fail(e instanceof Error ? e.message : String(e)));
