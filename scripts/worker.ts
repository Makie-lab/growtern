/**
 * Standalone notification worker (ADD §7.2, §8.4): `npm run worker`.
 * Use with DATABASE_URL (PostgreSQL). With PGlite the worker runs inside the web server instead.
 * Stops cleanly on SIGTERM/SIGINT: finishes the current batch; leases cover anything interrupted.
 */
import { getDb } from "@/server/db";
import { providerFromEnv } from "@/server/notifications/provider";
import { startWorkerLoop } from "@/server/notifications/worker";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("DATABASE_URL is not set. With the embedded PGlite database the worker runs inside `npm run dev`/`npm start`.");
    process.exit(1);
  }
  const db = await getDb();
  const provider = await providerFromEnv(db);
  const worker = startWorkerLoop(db, provider);
  console.info(`[worker] running (provider: ${provider.name})`);
  const shutdown = async () => {
    console.info("[worker] stopping…");
    await worker.stop();
    await db.close();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

void main();
