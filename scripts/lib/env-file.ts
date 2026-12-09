/**
 * Reading and writing the settings file .env (used by setup:env and setup:local).
 * Values already set are never replaced unless the caller asks for that key.
 */
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseEnv } from "./env";

export function envPath(root = process.cwd()) {
  return path.join(root, ".env");
}

/** A password that meets SQL Server's complexity policy and needs no quoting in .env. */
export function appPassword() {
  return `Gt${randomBytes(18).toString("base64url")}a7!`;
}

/** Values that setup creates when they are empty. */
const GENERATED: Record<string, () => string> = {
  DATA_ENCRYPTION_KEY: () => randomBytes(32).toString("base64"),
  MSSQL_PASSWORD: appPassword,
};

/**
 * Write a value the way parseEnv and Docker Compose both read it back: plain when it is
 * safe, otherwise in single quotes (taken literally, so a $ stays a $), or in double quotes
 * when the value holds a single quote. Throws when the value cannot be stored on one line.
 */
export function formatEnvValue(value: string): string {
  if (/[\r\n]/.test(value)) throw new Error("A value in .env cannot contain a line break.");
  if (value === "" || /^[A-Za-z0-9!@%^*_+\-=.,:?~/]+$/.test(value)) return value;
  if (!value.includes("'")) return `'${value}'`;
  if (!value.includes('"') && !value.includes("$")) return `"${value}"`;
  throw new Error("This value cannot be stored in .env: it holds both a single quote and a double quote or $.");
}

/**
 * Set KEY=value in the text of .env. The first KEY line keeps its place; any other KEY
 * lines are removed, because the last one would win (in Docker Compose as in parseEnv).
 */
export function setEnvValue(text: string, key: string, value: string): string {
  const line = `${key}=${formatEnvValue(value)}`;
  const isKey = new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=`);
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  let done = false;
  const out: string[] = [];
  for (const l of lines) {
    if (isKey.test(l)) {
      if (!done) out.push(line);
      done = true;
    } else {
      out.push(l);
    }
  }
  if (!done) {
    while (out.length && out[out.length - 1] === "") out.pop();
    out.push(line, "");
  }
  return out.join(eol);
}

export function readEnvFile(root = process.cwd()): string | null {
  const p = envPath(root);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/^\uFEFF/, "") : null;
}

export function writeEnvFile(text: string, root = process.cwd()) {
  const p = envPath(root);
  writeFileSync(p, text, { encoding: "utf8", mode: 0o600 });
  try {
    chmodSync(p, 0o600);
  } catch {
    /* Windows: file permissions are managed by the user account */
  }
}

/** Create .env from .env.example, or complete it: a new encryption key and app password when they are empty. */
export function ensureEnvFile(root = process.cwd()) {
  const existing = readEnvFile(root);
  const created = existing === null;
  let text = existing ?? readFileSync(path.join(root, ".env.example"), "utf8");
  const current = parseEnv(text);
  const filled: string[] = [];
  for (const [key, make] of Object.entries(GENERATED)) {
    if (current[key]) continue;
    text = setEnvValue(text, key, make());
    filled.push(key);
  }
  if (created || filled.length) writeEnvFile(text, root);
  return { created, filled, values: parseEnv(text) };
}

/** Set values in .env and in this process (so the rest of the run uses them). */
export function saveEnvValues(values: Record<string, string>, root = process.cwd()) {
  let text = readEnvFile(root) ?? "";
  for (const [k, v] of Object.entries(values)) {
    text = setEnvValue(text, k, v);
    process.env[k] = v;
  }
  writeEnvFile(text, root);
}
