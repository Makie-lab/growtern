/**
 * npm run start:local [-- --placeholder]   (on Windows: 2-Start-GrowTern.cmd and 3-Start-Placeholder.cmd)
 *
 * Starts GrowTern on this computer and opens it in the browser. Starts Docker Desktop and
 * GrowTern's SQL Server container when they are not running, offers to stop other containers
 * that hold its ports, and builds the website if it has not been built yet.
 *   (no option)     the study, at http://localhost:3000
 *   --placeholder   the made-up placeholder data, at http://localhost:3001 (created the first time)
 * Keep the window open while the system is used; closing it (or Ctrl+C) stops the website.
 */
import { fail, loadEnv, parseArgs } from "./lib/env";
import { runStart, stop } from "./lib/local";

loadEnv();
const { switches, rest } = parseArgs([]);
const unknown = [...[...switches].filter((s) => s !== "placeholder").map((s) => `--${s}`), ...rest];
if (unknown.length) fail(`Unknown option: ${unknown.join(" ")}. Usage: npm run start:local [-- --placeholder]`);

runStart({ placeholder: switches.has("placeholder") }).catch((e) =>
  stop(["GrowTern could not start because of an unexpected error:", e instanceof Error ? e.message : String(e)]),
);
