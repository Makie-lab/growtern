/**
 * npm run setup:local   (on Windows: double-click 1-Setup.cmd)
 *
 * Sets GrowTern up on this computer, step by step, and asks only what it cannot decide:
 *   1. .env: created from .env.example with a new encryption key (existing values are kept).
 *   2. SQL Server: a SQL Server already listening on port 1433, or GrowTern's SQL Server 2025
 *      Express container in Docker Desktop (compose.yaml). Offers to stop other containers that
 *      hold port 1433 (they keep their data).
 *   3. The administrator (sa) password: created or typed, then saved in .env.
 *   4. Starts SQL Server and waits for it. If the stored data use another administrator password,
 *      asks for that password, or changes it to the one in .env (data kept), or, only after
 *      typing DELETE, starts SQL Server again empty. Stops without changing anything if .env
 *      holds another encryption key than the stored answers.
 *   5. The database, its tables and the website's own login (as `npm run db:setup`).
 *   6. Builds the website, then offers to start it (as `npm run start:local`).
 * Safe to run again.
 */
import { randomInt } from "node:crypto";
import sql from "mssql";
import { loadEnv } from "./lib/env";
import { ensureEnvFile, saveEnvValues } from "./lib/env-file";
import * as L from "./lib/local";
import { mssqlSettingsFromEnv } from "@/lib/db/mssql";

const TOTAL = 6;
const SYMBOLS = "!@%^*_+-=.,:?~";

/** Why SQL Server or Docker would refuse this new password, or null if it is fine. */
function passwordProblem(pw: string): string | null {
  if (pw.length < 8 || pw.length > 64) return "Use 8 to 64 characters.";
  if (!/^[A-Za-z0-9!@%^*_+\-=.,:?~]+$/.test(pw)) return `Use only letters, digits and these symbols: ${SYMBOLS.split("").join(" ")}`;
  const sets = [/[A-Z]/, /[a-z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(pw)).length;
  if (sets < 3) return "Use at least three of these: capital letters, small letters, digits, symbols.";
  return null;
}

/** A strong password of letters and digits (easy to type into sqlcmd later, if ever needed). */
function generatePassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  let body = "";
  for (let i = 0; i < 16; i++) body += chars[randomInt(chars.length)];
  return `Gt${body}9`;
}

async function chooseNewPassword(): Promise<string> {
  L.say("  SQL Server needs a password for its administrator (sa). GrowTern saves it in .env.");
  L.say("  Press Enter to create a strong one automatically, or type your own:");
  L.say("  at least 8 characters, with capital letters, small letters and digits.");
  L.say(`  Symbols you may use: ${SYMBOLS.split("").join(" ")}`);
  for (;;) {
    const pw = await L.askHidden("  Password (Enter = create one): ");
    if (!pw) {
      L.ok("Created a strong password and saved it in .env (MSSQL_ADMIN_PASSWORD).");
      return generatePassword();
    }
    const problem = passwordProblem(pw);
    if (problem) {
      L.note(problem);
      continue;
    }
    if ((await L.askHidden("  Type it again: ")) !== pw) {
      L.note("The two passwords are different. Try again.");
      continue;
    }
    L.ok("Saved the password in .env (MSSQL_ADMIN_PASSWORD).");
    return pw;
  }
}

/** Ask for the password of an existing SQL Server until it works (3 tries). Saves it in .env. */
async function askExistingPassword(intro: string): Promise<void> {
  L.say(`  ${intro}`);
  for (let attempt = 1; attempt <= 3; attempt++) {
    const pw = await L.askHidden("  Password: ");
    if (!pw) L.stop("No password was typed. Nothing was changed.");
    const r = await L.tryLogin({ user: L.adminLogin().user, password: pw });
    if (r.ok) {
      saveEnvValues({ MSSQL_ADMIN_PASSWORD: pw });
      L.ok("SQL Server accepted the password. It is saved in .env (MSSQL_ADMIN_PASSWORD).");
      return;
    }
    if (r.kind === "unreachable") L.stop(["SQL Server stopped answering.", r.message]);
    L.note(attempt < 3 ? "SQL Server did not accept that password. Try again." : "SQL Server did not accept that password.");
  }
  L.stop(["The password did not work three times. Nothing was changed.", "If nobody knows it any more, see docs/LOCAL_SETUP.md, \"Changing the database passwords\"."]);
}

/** Wait until SQL Server accepts the administrator login. "login" = it answers but refuses the password. */
async function waitForAdmin(viaDocker: boolean): Promise<"ok" | "login"> {
  L.say("  Waiting for SQL Server to accept connections (the first start takes a minute or two)...");
  const started = Date.now();
  let lastStateCheck = started;
  let nextNote = started + 20_000;
  let refusedSince = 0;
  let refusals = 0;
  for (;;) {
    const r = await L.tryLogin(L.adminLogin());
    if (r.ok) return "ok";
    if (r.kind === "login") {
      refusedSince ||= Date.now();
      // Several refusals over 10 seconds: not a server that is still starting.
      if (++refusals >= 3 && Date.now() - refusedSince >= 10_000) return "login";
    } else {
      refusedSince = 0;
      refusals = 0;
    }
    if (Date.now() - started > 300_000) {
      if (viaDocker) L.failWithSqlLogs("SQL Server did not become ready within 5 minutes.");
      L.stop(["SQL Server did not become ready within 5 minutes.", r.message]);
    }
    if (viaDocker && Date.now() - lastStateCheck > 10_000) {
      lastStateCheck = Date.now();
      const state = L.sqlContainerState();
      if (state && ["exited", "dead", "restarting"].includes(state)) L.failWithSqlLogs("SQL Server stopped while it was starting.");
    }
    if (Date.now() > nextNote) {
      nextNote += 20_000;
      L.say(`  still waiting (${Math.round((Date.now() - started) / 1000)} s)...`);
    }
    await L.sleep(3000);
  }
}

/** GrowTern's container refuses the password in .env: its data were set up with another one. */
async function handleOtherPassword(): Promise<"retry" | "fixed"> {
  L.say("");
  L.note("SQL Server is running, but it does not accept the administrator password in .env.");
  L.say("       Its data were set up earlier with another administrator password.");
  L.say("         1      Type the password SQL Server uses now (it is then saved in .env)");
  L.say("         2      Change SQL Server's administrator password to the one in .env (all data are kept)");
  L.say("         3      Delete everything stored in this SQL Server and start it again with the password in .env");
  L.say("         Enter  Stop here and change nothing");
  const choice = await L.ask("  Choose 1, 2 or 3, or press Enter: ");
  if (choice === "1") {
    await askExistingPassword("Type the administrator password SQL Server uses now:");
    return "fixed";
  }
  if (choice === "2") {
    await L.setSqlAdminPasswordFromEnv();
    return "retry";
  }
  if (choice === "3") {
    L.note("This deletes every database in GrowTern's SQL Server, including any study responses and accounts.");
    if ((await L.ask("  Type DELETE to confirm, or press Enter to stop: ")) !== "DELETE") L.stop("Nothing was changed.");
    const down = L.stopSqlContainerAndDeleteData();
    if (down.status !== 0) L.stop(["Docker could not remove the SQL Server data:", down.stderr.trim()]);
    L.ok("Deleted the SQL Server data. Starting SQL Server again...");
    await L.startSqlContainer();
    return "retry";
  }
  L.stop(["Nothing was changed.", "Put the administrator password SQL Server uses in .env (MSSQL_ADMIN_PASSWORD), then run the setup again."]);
}

/**
 * Stop before anything is changed if the database already holds answers that the
 * encryption key in .env cannot read (for example a new .env next to an existing database).
 */
async function checkEncryptionKey() {
  const admin = mssqlSettingsFromEnv(process.env, true);
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(admin.database)) L.stop("MSSQL_DATABASE in .env may use only letters, digits and _.");
  const pool = await new sql.ConnectionPool({
    server: admin.host,
    port: admin.port,
    user: admin.user,
    password: admin.password,
    database: "master",
    options: { encrypt: admin.encrypt, trustServerCertificate: admin.trustServerCertificate, useUTC: true },
    connectionTimeout: 15_000,
  }).connect();
  try {
    const exists = await pool.request().input("db", sql.NVarChar(128), admin.database).query("SELECT DB_ID(@db) AS id");
    if (exists.recordset[0].id === null) {
      L.ok(`The database ${admin.database} does not exist yet; it is created next.`);
      return;
    }
    let rows: { id: string; answers_enc: string; n: number }[] = [];
    try {
      const r = await pool.request().query(
        `SELECT TOP 1 CAST(respondent_id AS NVARCHAR(36)) AS id, answers_enc, (SELECT COUNT(*) FROM [${admin.database}].growtern.responses) AS n
           FROM [${admin.database}].growtern.responses ORDER BY created_at`,
      );
      rows = r.recordset;
    } catch {
      rows = []; // no GrowTern tables yet
    }
    if (!rows.length) {
      L.ok(`The database ${admin.database} holds no answers yet.`);
      return;
    }
    const { dataKey, decryptJson } = await import("@/lib/security/crypto");
    try {
      dataKey();
    } catch (e) {
      L.stop([(e as Error).message]);
    }
    try {
      decryptJson(rows[0].answers_enc, `growtern:answers:${rows[0].id.toLowerCase()}`);
      L.ok(`The ${rows[0].n} stored response(s) can be read with the encryption key in .env.`);
    } catch {
      L.stop([
        `The database ${admin.database} holds ${rows[0].n} response(s) that the encryption key in .env cannot read.`,
        "This happens when this folder has a new .env and the answers were stored by another GrowTern folder.",
        "Copy the .env file of that folder into this folder, then run the setup again.",
        "Setup stopped here. The stored accounts and answers were not changed.",
      ]);
    }
  } finally {
    await pool.close();
  }
}

/** On Windows, why an installed SQL Server does not answer on port 1433 (for the message), or null. */
function installedSqlServerHint(): string | null {
  if (!L.isWindows) return null;
  for (const service of ["MSSQL$SQLEXPRESS", "MSSQLSERVER"]) {
    const r = L.run("sc", ["query", service], 20_000);
    if (r.status !== 0) continue;
    const state = /STATE\s*:\s*(\d+)/.exec(r.stdout)?.[1];
    if (state === "4") return `SQL Server (${service}) is installed and running, but not on port 1433: turn on TCP/IP on port 1433 (docs/LOCAL_SETUP.md, Windows, step 2).`;
    return `SQL Server (${service}) is installed but stopped: start it in Services, and turn on TCP/IP on port 1433 (docs/LOCAL_SETUP.md, Windows, step 2).`;
  }
  return null;
}

async function main() {
  loadEnv();
  L.say("GrowTern setup (this computer only)");
  L.say("Each step says what it does. Press Ctrl+C to stop at any time.");

  // 1. Settings file
  L.heading(1, TOTAL, "Settings file (.env)");
  const env = ensureEnvFile(L.ROOT);
  for (const [k, v] of Object.entries(env.values)) if (process.env[k] === undefined || env.filled.includes(k)) process.env[k] = v;
  if (env.created) L.ok("Created .env with a new encryption key and a password for the website's database login.");
  else L.ok(env.filled.length ? `.env exists; added ${env.filled.join(" and ")}.` : ".env exists; its values are kept.");
  if ((process.env.DB_PROVIDER ?? "mssql").toLowerCase() !== "mssql") L.stop("This setup is for SQL Server on this computer: DB_PROVIDER in .env must be mssql.");

  // 2. Which SQL Server
  L.heading(2, TOTAL, "SQL Server");
  const s = mssqlSettingsFromEnv(process.env, true);
  const localHost = ["127.0.0.1", "localhost", "::1"].includes(s.host.toLowerCase());
  let viaDocker = false;
  if (!localHost) {
    L.ok(`Using the SQL Server at ${s.host}:${s.port} named in .env (MSSQL_HOST).`);
  } else {
    const state = L.dockerState();
    const busy = await L.portInUse(s.port);
    if (busy && !(state.installed && state.running && L.containersOnPort(s.port).length)) {
      L.ok(`A SQL Server is already running on this computer (port ${s.port}). GrowTern uses it.`);
    } else if (state.installed) {
      viaDocker = true;
      const info = await L.ensureDocker();
      L.ok(`Docker Desktop is running (Docker ${info.ServerVersion ?? ""}). GrowTern's SQL Server runs in it.`);
      L.dockerNotes(info);
      if (!(await L.releaseContainers(s.port, "GrowTern's SQL Server"))) {
        L.stop([`GrowTern's SQL Server cannot start while another container uses port ${s.port}.`, "Stop that container, then run the setup again."]);
      }
    } else {
      const hint = installedSqlServerHint();
      L.stop([
        "No SQL Server was found on this computer, and Docker Desktop is not installed.",
        ...(hint ? [hint] : []),
        "GrowTern needs one of these:",
        "  - Docker Desktop (easiest): docs/WINDOWS_SETUP.md, step 2. Install it, open it, then run the setup again.",
        "  - SQL Server 2022 or 2025 Express installed directly: docs/LOCAL_SETUP.md, Windows.",
      ]);
    }
  }

  // 3. Administrator password
  L.heading(3, TOTAL, "SQL Server administrator password");
  const current = process.env.MSSQL_ADMIN_PASSWORD ?? "";
  if (viaDocker) {
    if (!current) {
      if (L.volumeExists()) {
        L.note("GrowTern's SQL Server was set up on this computer before. Type the administrator password used then, if you know it.");
        L.say("       If not, press Enter: the next step offers to change it, and the data are kept.");
      }
      saveEnvValues({ MSSQL_ADMIN_PASSWORD: await chooseNewPassword() });
    } else {
      saveEnvValues({ MSSQL_ADMIN_PASSWORD: current }); // writes it the way Docker reads it back
      L.ok("Using the administrator password in .env.");
    }
  } else if (!current) {
    await askExistingPassword(`Type the password of the SQL Server administrator (${s.user}), chosen when SQL Server was installed:`);
  } else {
    L.ok("Using the administrator password in .env.");
  }

  // 4. Start SQL Server, check the password and the encryption key
  L.heading(4, TOTAL, viaDocker ? "Starting SQL Server" : "Connecting to SQL Server");
  if (viaDocker) {
    await L.startSqlContainer();
    let resets = 0;
    for (;;) {
      if ((await waitForAdmin(true)) === "ok") break;
      if (resets > 0) L.stop(["SQL Server still does not accept the password in .env after starting again.", "Run the setup again; if it keeps failing, see docs/WINDOWS_SETUP.md, \"Problems\"."]);
      if ((await handleOtherPassword()) === "retry") resets++;
      else break;
    }
  } else {
    const r = await L.tryLogin(L.adminLogin());
    if (!r.ok && r.kind === "unreachable") {
      const hint = installedSqlServerHint();
      L.stop([`SQL Server at ${s.host}:${s.port} does not answer.`, ...(hint ? [hint] : []), r.message]);
    }
    if (!r.ok) {
      L.note("SQL Server does not accept the administrator password in .env.");
      await askExistingPassword(`Type the password of the SQL Server administrator (${s.user}):`);
    }
  }
  L.ok("SQL Server accepts the administrator login.");
  await checkEncryptionKey();

  // 5. Database, tables and the website's login
  L.heading(5, TOTAL, "Database, tables and the website's login");
  const { setupMssql } = await import("@/lib/db/setup");
  await setupMssql(process.env, (m) => L.ok(m));
  const { createMssqlClient } = await import("@/lib/db/mssql");
  const { countRows } = await import("@/lib/db/repo");
  const db = await createMssqlClient(mssqlSettingsFromEnv(process.env, false));
  const counts = await countRows(db);
  await db.close();
  L.ok(`The website can connect: ${counts.accounts} account(s), ${counts.responses} response(s) stored.`);

  // 6. Build
  L.heading(6, TOTAL, "Building the website");
  for (const port of [L.STUDY_PORT, L.PLACEHOLDER_PORT]) {
    if (!(await L.portInUse(port))) continue;
    const owner = L.portOwner(port);
    if (owner && /node/i.test(owner)) {
      L.stop([`GrowTern still runs in another window (port ${port}, ${owner}).`, "Close that window first, because the build replaces the files it uses. Then run the setup again."]);
    }
  }
  L.say("  This takes a minute or two...");
  if ((await L.buildWebsite()) !== 0) L.stop("The website could not be built (see the messages above).");
  L.ok("The website is built.");

  L.say("\nSetup is complete.");
  L.say("  Back up two lines of .env now: DATA_ENCRYPTION_KEY=... and MSSQL_ADMIN_PASSWORD=...");
  L.say("  Copy them to a safe place, for example a password manager. Without the key, nobody can read");
  L.say("  the stored answers. Never share .env.");
  L.say(L.isWindows ? "  Next time, double-click 2-Start-GrowTern.cmd." : "  Next time, run: npm run start:local");
  L.say("");
  if (await L.askYesNo("Start GrowTern now?")) await L.runStart({ placeholder: false });
}

main().catch((e) => L.stop(["The setup stopped because of an unexpected error:", e instanceof Error ? e.message : String(e)]));
