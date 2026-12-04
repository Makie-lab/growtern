/**
 * Shared steps of `npm run setup:local` and `npm run start:local` (on Windows: 1-Setup.cmd,
 * 2-Start-GrowTern.cmd and 3-Start-Placeholder.cmd): Docker Desktop and the SQL Server
 * container of compose.yaml, the database logins, ports, prompts, the website and the browser.
 * Output is plain ASCII, so it reads the same in every Windows console.
 */
import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync } from "node:fs";
import net from "node:net";
import path from "node:path";
import { createInterface } from "node:readline";
import sql from "mssql";
import { mssqlSettingsFromEnv } from "@/lib/db/mssql";
import { PLACEHOLDER_DATABASE } from "@/lib/study/settings";

export const ROOT = process.cwd();
/** Must match `name:` in compose.yaml, so every GrowTern folder uses the same SQL Server data. */
export const PROJECT = "growtern-study";
export const SERVICE = "sqlserver";
export const VOLUME = `${PROJECT}_growtern-sql`;
/** The port compose.yaml publishes SQL Server on (127.0.0.1 only). */
export const SQL_PORT = 1433;
export const STUDY_PORT = 3000;
export const PLACEHOLDER_PORT = 3001;
export const isWindows = process.platform === "win32";
export const isMac = process.platform === "darwin";

const NODE = process.execPath;
const TSX = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
const NEXT = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ───────────────────────────── output ─────────────────────────────

export const say = (message = "") => console.log(message);
export const ok = (message: string) => console.log(`  [ok] ${message}`);
export const note = (message: string) => console.log(`  [!]  ${message}`);
export function heading(step: number, total: number, title: string) {
  console.log(`\n[${step}/${total}] ${title}`);
}
/** Print the reason and stop with exit code 1. */
export function stop(lines: string | string[]): never {
  const [first, ...rest] = Array.isArray(lines) ? lines : [lines];
  console.log(`\n  [x]  ${first}`);
  for (const line of rest) console.log(`       ${line}`);
  console.log("");
  process.exit(1);
}

// ───────────────────────────── prompts ─────────────────────────────

export function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.on("SIGINT", () => {
      rl.close();
      process.stdout.write("\n");
      process.exit(130);
    });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

export async function askYesNo(question: string, defaultYes = true): Promise<boolean> {
  for (;;) {
    const a = (await ask(`${question} ${defaultYes ? "[Y/n]" : "[y/N]"} `)).toLowerCase();
    if (a === "") return defaultYes;
    if (a === "y" || a === "yes") return true;
    if (a === "n" || a === "no") return false;
  }
}

/** Ask for a password; each typed character shows as *. */
export function askHidden(question: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) return ask(question);
  return new Promise((resolve) => {
    process.stdout.write(question);
    let value = "";
    const cleanup = () => {
      stdin.removeListener("data", onData);
      stdin.setRawMode(false);
      stdin.pause();
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          cleanup();
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          cleanup();
          process.stdout.write("\n");
          process.exit(130);
        }
        if (ch === "\u0008" || ch === "\u007f") {
          if (value) {
            value = value.slice(0, -1);
            process.stdout.write("\b \b");
          }
          continue;
        }
        if (ch === "\u001b") return; // arrow and function keys: ignore the rest of the sequence
        if (ch < " ") continue;
        value += ch;
        process.stdout.write("*");
      }
    };
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");
    stdin.on("data", onData);
    stdin.resume();
  });
}

// ───────────────────────────── commands ─────────────────────────────

export interface RunResult {
  status: number | null;
  stdout: string;
  stderr: string;
  /** The program is not installed (or not on the PATH). */
  missing: boolean;
}

export function run(command: string, args: string[], timeoutMs = 60_000): RunResult {
  const r = spawnSync(command, args, { cwd: ROOT, encoding: "utf8", timeout: timeoutMs, windowsHide: true });
  return {
    status: r.status,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? "",
    missing: (r.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT",
  };
}

/** The last lines a command printed, for messages. */
export const lastLines = (r: RunResult, n = 8) => `${r.stdout}\n${r.stderr}`.trim().split(/\r?\n/).filter(Boolean).slice(-n);

/** Run a command in this window (its output shows as it runs); resolves with the exit code. */
export function runInWindow(command: string, args: string[], env: NodeJS.ProcessEnv = process.env): Promise<number> {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: ROOT, stdio: "inherit", env });
    child.on("error", () => resolve(1));
    child.on("close", (code) => resolve(code ?? 1));
  });
}

/** Run a GrowTern script (scripts/*.ts) in this window. */
export const runScript = (script: string, args: string[], env: NodeJS.ProcessEnv = process.env) =>
  runInWindow(NODE, [TSX, "--tsconfig", "tsconfig.json", path.join("scripts", script), ...args], env);

export const buildWebsite = () => runInWindow(NODE, [NEXT, "build"]);
export const websiteBuilt = () => existsSync(path.join(ROOT, ".next", "BUILD_ID"));

// ───────────────────────────── Docker ─────────────────────────────

export const docker = (args: string[], timeoutMs?: number) => run("docker", args, timeoutMs);

export interface DockerInfo {
  ServerVersion?: string;
  OSType?: string;
  Architecture?: string;
  MemTotal?: number;
  /** Set when the client works but the engine does not answer. */
  ServerErrors?: string[] | null;
}

export type DockerState = { installed: false } | { installed: true; running: false; error: string } | { installed: true; running: true; info: DockerInfo };

/**
 * Docker Desktop's folders on Windows: the per-user installation (the installer's default)
 * and the installation for all users.
 */
function dockerDesktopDirs(): string[] {
  if (!isWindows) return [];
  const dirs = [
    process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Programs", "DockerDesktop") : "",
    path.join(process.env.ProgramFiles ?? "C:\\Program Files", "Docker", "Docker"),
  ];
  return dirs.filter((d) => d && existsSync(d));
}

/**
 * Windows: when docker.exe is not on the PATH (for example right after Docker Desktop was
 * installed, before signing out and in again), use the one in Docker Desktop's folder.
 */
function findDockerCli(): boolean {
  for (const dir of dockerDesktopDirs()) {
    const bin = path.join(dir, "resources", "bin");
    if (existsSync(path.join(bin, "docker.exe"))) {
      process.env.PATH = `${bin}${path.delimiter}${process.env.PATH ?? ""}`;
      return true;
    }
  }
  return false;
}

export function dockerState(): DockerState {
  let version = docker(["--version"], 20_000);
  if (version.missing && findDockerCli()) version = docker(["--version"], 20_000);
  if (version.missing) return { installed: false };
  const r = docker(["info", "--format", "{{json .}}"], 30_000);
  let info: DockerInfo = {};
  try {
    info = JSON.parse(r.stdout.trim() || "{}");
  } catch {
    /* not JSON: the engine did not answer */
  }
  if (r.status === 0 && info.ServerVersion) return { installed: true, running: true, info };
  // With the engine down, `docker info` may still exit 0 and print the client's details as JSON.
  const lines = [...(Array.isArray(info.ServerErrors) ? info.ServerErrors.map(String) : []), ...r.stderr.split(/\r?\n/), ...r.stdout.split(/\r?\n/)]
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("{"));
  return { installed: true, running: false, error: (lines[0] ?? "").slice(0, 300) };
}

function startDockerDesktop(): boolean {
  if (isWindows) {
    const exe = dockerDesktopDirs()
      .map((d) => path.join(d, "Docker Desktop.exe"))
      .find((p) => existsSync(p));
    if (!exe) return false;
    const child = spawn(exe, [], { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
    return true;
  }
  if (isMac) return run("open", ["-a", "Docker"], 20_000).status === 0;
  return false;
}

/** Docker running in Linux-container mode, with Docker Compose; starts Docker Desktop when it is closed. */
export async function ensureDocker(): Promise<DockerInfo> {
  let state = dockerState();
  if (!state.installed) {
    stop(["Docker is not installed on this computer.", "Install Docker Desktop (docs/WINDOWS_SETUP.md, step 2, or docs/LOCAL_SETUP.md), open it, then try again."]);
  }
  if (!state.running) {
    if (startDockerDesktop()) say("  Docker Desktop is not running. Starting it now...");
    else say("  Docker is not running. Open Docker Desktop; this window waits for it...");
    const started = Date.now();
    const until = started + 240_000;
    let nextNote = started + 20_000;
    while (!state.running) {
      if (Date.now() > until) {
        stop([
          "Docker Desktop did not start within 4 minutes.",
          "Open Docker Desktop yourself and wait until it says \"Engine running\", then try again.",
          ...(state.error ? [`Docker said: ${state.error}`] : []),
        ]);
      }
      await sleep(3000);
      state = dockerState();
      if (!state.installed) stop("Docker is no longer installed.");
      if (!state.running && Date.now() > nextNote) {
        nextNote += 20_000;
        say(`  still waiting for Docker Desktop (${Math.round((Date.now() - started) / 1000)} s)...`);
      }
    }
    ok("Docker Desktop is running.");
  }
  const info = state.info;
  if ((info.OSType ?? "linux").toLowerCase() !== "linux") {
    stop([
      "Docker Desktop is set to Windows containers. SQL Server needs Linux containers.",
      "Right-click the Docker icon next to the clock and choose \"Switch to Linux containers\", then try again.",
    ]);
  }
  if (docker(["compose", "version"], 20_000).status !== 0) {
    stop(["Docker Compose is missing. Update Docker Desktop to its latest version, then try again."]);
  }
  return info;
}

/** Notes about this Docker installation that can keep SQL Server from starting. */
export function dockerNotes(info: DockerInfo) {
  if (info.MemTotal && info.MemTotal < 2_200_000_000) {
    note(`Docker Desktop has ${(info.MemTotal / 1e9).toFixed(1)} GB of memory; SQL Server needs at least 2 GB. Give Docker more memory if SQL Server does not start.`);
  }
  if (/arm|aarch/i.test(info.Architecture ?? "")) {
    note(
      isMac
        ? "This Mac has an Apple chip: SQL Server runs through Rosetta. In Docker Desktop, Settings > General, \"Use Rosetta for x86_64/amd64 emulation\" must be on."
        : "This computer has an ARM processor. SQL Server is made for x86-64 processors and may not run here.",
    );
  }
}

export interface Container {
  name: string;
  image: string;
  project: string;
  service: string;
}

/** Running containers that publish this port on this computer. */
export function containersOnPort(port: number): Container[] {
  const r = docker(["ps", "--filter", `publish=${port}`, "--format", "{{json .}}"], 30_000);
  if (r.status !== 0) return [];
  return r.stdout
    .split(/\r?\n/)
    .filter((l) => l.trim().startsWith("{"))
    .flatMap((line) => {
      try {
        const j = JSON.parse(line);
        const labels: Record<string, string> = {};
        for (const kv of String(j.Labels ?? "").split(",")) {
          const i = kv.indexOf("=");
          if (i > 0) labels[kv.slice(0, i)] = kv.slice(i + 1);
        }
        return [{ name: String(j.Names), image: String(j.Image), project: labels["com.docker.compose.project"] ?? "", service: labels["com.docker.compose.service"] ?? "" }];
      } catch {
        return [];
      }
    });
}

export const isOurs = (c: Container) => c.project === PROJECT && c.service === SERVICE;

/**
 * Offer to stop other Docker containers that hold a port GrowTern needs. Stopping keeps
 * their data; they also stop starting with Docker Desktop. Returns false if the user says no.
 */
export async function releaseContainers(port: number, needs: string): Promise<boolean> {
  for (const c of containersOnPort(port).filter((x) => !isOurs(x))) {
    say(`  Port ${port} is used by another Docker container: ${c.name} (${c.image}).`);
    say(`  ${needs} needs this port. Stopping that container keeps its data, and it no longer starts with Docker Desktop.`);
    if (!(await askYesNo(`  Stop ${c.name} now?`))) return false;
    docker(["update", "--restart=no", c.name], 60_000);
    const r = docker(["stop", c.name], 180_000);
    if (r.status !== 0) stop([`Could not stop ${c.name}.`, r.stderr.trim()]);
    ok(`Stopped ${c.name}.`);
  }
  return true;
}

export const volumeExists = () => docker(["volume", "inspect", VOLUME], 30_000).status === 0;

/** State of GrowTern's SQL Server container ("running", "exited", "restarting", ...), or null if there is none. */
export function sqlContainerState(): string | null {
  const r = docker(["compose", "ps", "-a", "--format", "json", SERVICE], 30_000);
  const text = r.stdout.trim();
  if (r.status !== 0 || !text) return null;
  let items: { Service?: string; State?: string }[] = [];
  try {
    const j = JSON.parse(text);
    items = Array.isArray(j) ? j : [j];
  } catch {
    items = text.split(/\r?\n/).flatMap((l) => {
      try {
        return [JSON.parse(l)];
      } catch {
        return [];
      }
    });
  }
  const c = items.find((i) => i.Service === SERVICE) ?? items[0];
  return c ? String(c.State ?? "").toLowerCase() : null;
}

export const sqlLogs = (lines = 40) => docker(["compose", "logs", "--no-color", "--tail", String(lines), SERVICE], 30_000).stdout;

/** What the SQL Server log says went wrong, in plain words, or null. */
export function explainSqlLogs(log: string): string[] | null {
  if (/password validation failed|does not meet sql server password policy/i.test(log)) {
    return ["SQL Server refused the administrator password in .env as too weak.", "Use at least 8 characters with capital letters, small letters and digits."];
  }
  if (/at least 2000 megabytes|minimum of 2000 MB/i.test(log)) {
    return ["SQL Server needs at least 2 GB of memory, and Docker Desktop gives it less.", "Close other programs or give Docker Desktop more memory, then try again."];
  }
  if (/assertion failed|rt_sigreturn|xsave/i.test(log)) {
    return [
      "SQL Server crashed under processor emulation.",
      "On a Mac with an Apple chip: update Docker Desktop and macOS, and check that Rosetta is on (Docker Desktop, Settings > General).",
    ];
  }
  return null;
}

/** Stop the setup and show why SQL Server stopped. */
export function failWithSqlLogs(reason: string): never {
  const log = sqlLogs(40);
  const known = explainSqlLogs(log);
  if (known) stop(known);
  const tail = log.trim().split(/\r?\n/).slice(-12);
  stop([reason, ...(tail.length ? ["The last messages of SQL Server:", ...tail.map((l) => `  ${l}`)] : [])]);
}

/** Start GrowTern's SQL Server container (downloads it the first time). */
export async function startSqlContainer() {
  const images = docker(["compose", "config", "--images"], 30_000);
  const image = images.status === 0 ? images.stdout.trim().split(/\r?\n/)[0] : "";
  if (image && docker(["image", "inspect", image], 30_000).status !== 0) {
    say(`  Downloading SQL Server (${image}). It is more than 1 GB, so this takes a while...`);
    if ((await runInWindow("docker", ["compose", "pull", SERVICE])) !== 0) {
      stop(["SQL Server could not be downloaded.", "Check the internet connection, then try again."]);
    }
  } else if (!image) {
    say("  Starting SQL Server. If it has not been downloaded yet (more than 1 GB), this takes several minutes...");
  }
  const portTaken = (r: RunResult) => /already allocated|address already in use|ports are not available|only one usage of each socket/i.test(`${r.stdout}\n${r.stderr}`);
  let up = run("docker", ["compose", "up", "-d", SERVICE], 600_000);
  // A container stopped a moment ago can keep the port for a few more seconds.
  for (let i = 0; i < 4 && up.status !== 0 && portTaken(up) && !(await portInUse(SQL_PORT)); i++) {
    await sleep(5000);
    up = run("docker", ["compose", "up", "-d", SERVICE], 600_000);
  }
  if (up.status === 0) return;
  if (portTaken(up)) {
    const owner = portOwner(SQL_PORT);
    stop([
      `Port ${SQL_PORT} is used by ${owner ?? "another program"}, so GrowTern's SQL Server cannot start.`,
      `It may be a SQL Server installed on this computer. Stop it, or let GrowTern use it: ${isWindows ? "docs/WINDOWS_SETUP.md" : "docs/LOCAL_SETUP.md"}, "Problems".`,
    ]);
  }
  stop(["Docker could not start SQL Server:", ...lastLines(up)]);
}

export function stopSqlContainerAndDeleteData() {
  return run("docker", ["compose", "down", "-v"], 300_000);
}

/**
 * Change the administrator (sa) password of the stored SQL Server data to the one in .env;
 * every database is kept. SQL Server runs once in its setup mode in a one-off container
 * (what `mssql-conf set-sa-password` does on Linux), then the container starts as usual.
 */
export async function setSqlAdminPasswordFromEnv() {
  const stopped = run("docker", ["compose", "stop", SERVICE], 180_000);
  if (stopped.status !== 0) stop(["Docker could not stop SQL Server:", ...lastLines(stopped)]);
  say("  Changing the administrator password (up to a minute)...");
  const r = run("docker", ["compose", "run", "--rm", "-T", "--no-deps", SERVICE, "/opt/mssql/bin/sqlservr", "--setup", "--reset-sa-password"], 600_000);
  if (r.status !== 0) {
    run("docker", ["compose", "up", "-d", SERVICE], 600_000); // as it was: the old password still works
    stop(explainSqlLogs(`${r.stdout}\n${r.stderr}`) ?? ["SQL Server could not change the administrator password:", ...lastLines(r)]);
  }
  ok("SQL Server now uses the administrator password in .env. All data are kept.");
  await startSqlContainer();
}

// ───────────────────────────── SQL Server logins ─────────────────────────────

export interface Login {
  user: string;
  password: string;
}

export type LoginResult = { ok: true } | { ok: false; kind: "login" | "unreachable"; message: string };

/** Try to sign in to SQL Server (database master), as the administrator or as the website's login. */
export async function tryLogin(login: Login): Promise<LoginResult> {
  const s = mssqlSettingsFromEnv(process.env, false);
  try {
    const pool = await new sql.ConnectionPool({
      server: s.host,
      port: s.port,
      user: login.user,
      password: login.password,
      database: "master",
      options: { encrypt: s.encrypt, trustServerCertificate: s.trustServerCertificate, useUTC: true },
      connectionTimeout: 10_000,
    }).connect();
    await pool.close();
    return { ok: true };
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const message = err.message ?? String(e);
    // "Server is in script upgrade mode" and similar: SQL Server is still starting.
    if (err.code === "ELOGIN" && !/upgrade|recovery|starting/i.test(message)) return { ok: false, kind: "login", message };
    return { ok: false, kind: "unreachable", message };
  }
}

export const adminLogin = (): Login => {
  const s = mssqlSettingsFromEnv(process.env, true);
  return { user: s.user, password: s.password };
};
export const appLogin = (): Login => {
  const s = mssqlSettingsFromEnv(process.env, false);
  return { user: s.user, password: s.password };
};

/** Whether the website's login can use a database: "ok", "missing" (no such database) or "no-access". */
export async function appDatabaseAccess(database: string): Promise<"ok" | "missing" | "no-access"> {
  const s = mssqlSettingsFromEnv(process.env, false);
  const pool = await new sql.ConnectionPool({
    server: s.host,
    port: s.port,
    user: s.user,
    password: s.password,
    database: "master",
    options: { encrypt: s.encrypt, trustServerCertificate: s.trustServerCertificate, useUTC: true },
    connectionTimeout: 10_000,
  }).connect();
  try {
    const r = await pool.request().input("db", sql.NVarChar(128), database).query("SELECT HAS_DBACCESS(@db) AS access");
    const access = r.recordset[0]?.access;
    return access === null || access === undefined ? "missing" : access === 1 ? "ok" : "no-access";
  } finally {
    await pool.close();
  }
}

// ───────────────────────────── ports ─────────────────────────────

/** Whether a program on this computer accepts connections on the port. */
export function portInUse(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    const done = (used: boolean) => {
      socket.destroy();
      resolve(used);
    };
    socket.setTimeout(4000, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

/** The program that listens on the port, for messages ("node.exe (process 1234)"), or null. */
export function portOwner(port: number): string | null {
  if (isWindows) {
    const r = run("netstat", ["-ano", "-p", "TCP"], 30_000);
    for (const line of r.stdout.split(/\r?\n/)) {
      const f = line.trim().split(/\s+/);
      // Listening sockets have no remote end: 0.0.0.0:0. The state word itself is translated on some Windows versions.
      if (f.length < 5 || f[0].toUpperCase() !== "TCP" || !f[1].endsWith(`:${port}`) || f[2] !== "0.0.0.0:0") continue;
      const pid = f[4];
      const t = run("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], 30_000);
      const name = /^"([^"]+)"/.exec(t.stdout.trim())?.[1];
      return name ? `${name} (process ${pid})` : `process ${pid}`;
    }
    return null;
  }
  const r = run("lsof", ["+c", "0", "-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-Fpc"], 30_000);
  if (r.missing || r.status !== 0) return null;
  const pid = /^p(\d+)/m.exec(r.stdout)?.[1];
  const name = /^c(.+)$/m.exec(r.stdout)?.[1];
  return pid ? `${name ?? "a program"} (process ${pid})` : null;
}

/** Stop with a clear message unless the port is free; offers to stop a Docker container that holds it. */
export async function ensurePortFree(port: number, needs: string, dockerRunning: boolean) {
  if (!(await portInUse(port))) return;
  if (dockerRunning && containersOnPort(port).length) {
    if (!(await releaseContainers(port, needs))) stop(`${needs} cannot start while port ${port} is in use.`);
    if (!(await portInUse(port))) return;
  }
  const owner = portOwner(port);
  stop([
    `Port ${port} is already in use${owner ? ` by ${owner}` : ""}.`,
    /node/i.test(owner ?? "")
      ? "It may be another GrowTern window that is still open. Close it, then try again."
      : "Close the program that uses it, then try again.",
  ]);
}

// ───────────────────────────── browser and website ─────────────────────────────

export function openBrowser(url: string) {
  if (process.env.GROWTERN_NO_BROWSER) return;
  const command = isWindows ? "explorer.exe" : isMac ? "open" : "xdg-open";
  try {
    const child = spawn(command, [url], { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    /* no browser: the address is printed anyway */
  }
}

async function waitForWebsite(port: number, child: ChildProcess, timeoutMs = 120_000): Promise<boolean> {
  const until = Date.now() + timeoutMs;
  while (Date.now() < until && child.exitCode === null) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/sign-in`, { redirect: "manual", signal: AbortSignal.timeout(5000) });
      if (r.status < 500) return true;
    } catch {
      /* not listening yet */
    }
    await sleep(1000);
  }
  return false;
}

/** SQL Server answers the website's login; starts GrowTern's SQL Server container in Docker when needed. */
async function ensureSqlServerForWebsite(): Promise<boolean> {
  let result = await tryLogin(appLogin());
  if (result.ok) return false;
  const s = mssqlSettingsFromEnv(process.env, false);
  const localHost = ["127.0.0.1", "localhost", "::1"].includes(s.host.toLowerCase());
  const state = dockerState();
  if (!localHost || !state.installed) {
    if (result.kind === "login") {
      stop(["SQL Server does not accept the website's login (growtern_app).", "Run the setup again: 1-Setup.cmd on Windows, or npm run setup:local."]);
    }
    stop([
      `SQL Server does not answer at ${s.host}:${s.port}.`,
      isWindows ? "If it is installed on this computer, start it: Start menu > Services > SQL Server (SQLEXPRESS) > Start." : "Start SQL Server, then try again.",
    ]);
  }
  say("  Starting SQL Server in Docker Desktop...");
  await ensureDocker();
  if (!(await releaseContainers(s.port, "GrowTern's SQL Server"))) stop("GrowTern cannot start while another container uses port 1433.");
  if (!sqlContainerState() && !volumeExists()) stop(["GrowTern's SQL Server is not set up on this computer yet.", "Run the setup first: 1-Setup.cmd on Windows, or npm run setup:local."]);
  await startSqlContainer();
  const started = Date.now();
  let lastState = started;
  let loginFails = 0;
  while (!result.ok) {
    if (result.kind === "login" && ++loginFails >= 4) {
      stop(["SQL Server does not accept the website's login (growtern_app).", "Run the setup again: 1-Setup.cmd on Windows, or npm run setup:local."]);
    }
    if (Date.now() - started > 300_000) failWithSqlLogs("SQL Server did not become ready within 5 minutes.");
    if (Date.now() - lastState > 10_000) {
      lastState = Date.now();
      const st = sqlContainerState();
      if (st && ["exited", "dead", "restarting"].includes(st)) failWithSqlLogs("SQL Server stopped.");
    }
    await sleep(3000);
    result = await tryLogin(appLogin());
  }
  ok("SQL Server is ready.");
  return true;
}

/**
 * Start the website in this window and open it in the browser: the study at port 3000, or
 * the placeholder data at port 3001 (creating them the first time). Never returns.
 */
export async function runStart({ placeholder }: { placeholder: boolean }): Promise<never> {
  if (!existsSync(path.join(ROOT, ".env"))) stop(["GrowTern is not set up yet.", "Run the setup first: 1-Setup.cmd on Windows, or npm run setup:local."]);
  const port = placeholder ? PLACEHOLDER_PORT : STUDY_PORT;
  const database = placeholder ? PLACEHOLDER_DATABASE : mssqlSettingsFromEnv(process.env, false).database;
  say(placeholder ? "\nGrowTern with placeholder data (made up; never study data)" : "\nGrowTern");

  const viaDocker = await ensureSqlServerForWebsite();
  const access = await appDatabaseAccess(database);
  if (access !== "ok") {
    if (!placeholder) stop(["The GrowTern database is not set up on this SQL Server yet.", "Run the setup first: 1-Setup.cmd on Windows, or npm run setup:local."]);
    say("  The placeholder data do not exist yet. Creating them (about a minute)...");
    if ((await runScript("placeholder.ts", ["create"])) !== 0) stop("The placeholder data could not be created (see the messages above).");
  }

  await ensurePortFree(port, placeholder ? "The placeholder website" : "The GrowTern website", viaDocker || dockerState().installed);
  if (!websiteBuilt()) {
    say("  Building the website (a minute or two)...");
    if ((await buildWebsite()) !== 0) stop("The website could not be built (see the messages above).");
  }

  const child = placeholder
    ? spawn(NODE, [TSX, "--tsconfig", "tsconfig.json", path.join("scripts", "placeholder.ts"), "start"], { cwd: ROOT, stdio: "inherit" })
    : spawn(NODE, [NEXT, "start", "-H", "127.0.0.1", "-p", String(port)], { cwd: ROOT, stdio: "inherit" });
  process.on("SIGINT", () => undefined); // Ctrl+C reaches the website too; wait for it to stop
  child.on("exit", (code) => process.exit(code ?? 0));

  const url = `http://localhost:${port}`;
  if (await waitForWebsite(port, child)) {
    say(`\n  ${placeholder ? "The placeholder data are" : "GrowTern is"} running at ${url}`);
    say("  Keep this window open while you use it. To stop, close the window or press Ctrl+C.\n");
    openBrowser(url);
  }
  return new Promise<never>(() => undefined);
}
