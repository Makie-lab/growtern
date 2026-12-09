/**
 * Load .env.local and .env into process.env for the command-line tools, the same files
 * Next.js reads (values already set in the environment win; .env.local wins over .env).
 * ENV_FILE=.env.azure loads only that file instead, so the tools can reach the hosted
 * database without touching the local settings.
 */
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (!m) continue;
    let value = m[2];
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }
    out[m[1]] = value;
  }
  return out;
}

export function loadEnv(root = process.cwd()) {
  const fromShell = new Set(Object.keys(process.env));
  const only = process.env.ENV_FILE;
  if (only && !existsSync(path.resolve(root, only))) throw new Error(`ENV_FILE=${only} was not found.`);
  for (const file of only ? [only] : [".env.local", ".env"]) {
    const p = path.resolve(root, file);
    if (!existsSync(p)) continue;
    for (const [k, v] of Object.entries(parseEnv(readFileSync(p, "utf8")))) {
      if (!fromShell.has(k) && process.env[k] === undefined) process.env[k] = v;
    }
  }
}

/**
 * Command-line options: `--name value` or `--name=value` for the names in `valued`; any
 * other `--name` is a yes/no switch. Everything else is returned in `rest`.
 */
export function parseArgs(valued: string[], argv = process.argv.slice(2)) {
  const values: Record<string, string> = {};
  const switches = new Set<string>();
  const rest: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) {
      rest.push(a);
      continue;
    }
    const eq = a.indexOf("=");
    const name = eq > 0 ? a.slice(2, eq) : a.slice(2);
    if (valued.includes(name)) {
      const value = eq > 0 ? a.slice(eq + 1) : argv[++i];
      if (value === undefined) throw new Error(`--${name} needs a value`);
      values[name] = value;
    } else {
      switches.add(name);
    }
  }
  return { values, switches, rest };
}

export function fail(message: string): never {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}
