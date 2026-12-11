/**
 * Process-wide database handle. Created once, migrated and seeded on first use.
 * Stored on globalThis so Next.js dev reloads and the in-process worker share one PGlite instance.
 */
import { createDb, type Db } from "./client";
import { migrate } from "./migrate";
import { seedAll } from "@/server/seed";

const globalForDb = globalThis as unknown as { __growternDb?: Promise<Db> };

async function init(): Promise<Db> {
  const db = await createDb();
  if (process.env.AUTO_MIGRATE !== "false") {
    const ran = await migrate(db);
    if (ran.length) console.info(`[db] applied migrations: ${ran.join(", ")}`);
  }
  // The worker's database role cannot write reference data, so it runs with SEED=false.
  if (process.env.SEED === "false") return db;
  const seeded = await seedAll(db);
  if (seeded.password && seeded.staffAccounts.length && process.env.NODE_ENV !== "production") {
    console.info(
      `[db] ${db.kind} ready. Local staff sign-ins (password "${seeded.password}"): ` +
        seeded.staffAccounts.filter((a) => a.role !== "expert").map((a) => `${a.email} (${a.role})`).join(", ") +
        ", plus each sample expert's @example.com address (expert)."
    );
  }
  return db;
}

export function getDb(): Promise<Db> {
  globalForDb.__growternDb ??= init().catch((err) => {
    globalForDb.__growternDb = undefined;
    throw err;
  });
  return globalForDb.__growternDb;
}
