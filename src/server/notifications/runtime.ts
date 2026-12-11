/**
 * Where the notification worker runs.
 *
 * WORKER_MODE=in-process (default with PGlite): started by src/instrumentation.ts inside the
 *   Next.js server, because PGlite allows one process per data directory.
 * WORKER_MODE=separate (default with DATABASE_URL): run `npm run worker` as its own process
 *   with its own database role (ADD §7.2, §8.4). The web server does not start one.
 */
import { getDb } from "@/server/db";
import { providerFromEnv } from "./provider";
import { startWorkerLoop, type WorkerHandle } from "./worker";

const g = globalThis as unknown as { __growternWorker?: Promise<WorkerHandle> };

export function workerMode(): "in-process" | "separate" | "off" {
  const mode = process.env.WORKER_MODE;
  if (mode === "in-process" || mode === "separate" || mode === "off") return mode;
  return process.env.DATABASE_URL ? "separate" : "in-process";
}

export function startWorker(): Promise<WorkerHandle> {
  g.__growternWorker ??= (async () => {
    const db = await getDb();
    const provider = await providerFromEnv(db);
    console.info(`[worker] started (provider: ${provider.name}, database: ${db.kind})`);
    return startWorkerLoop(db, provider);
  })();
  return g.__growternWorker;
}
