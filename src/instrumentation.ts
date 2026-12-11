/** Next.js startup hook: prepares the database and, with PGlite, runs the worker in-process. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getDb } = await import("@/server/db");
  await getDb();
  const { startWorker, workerMode } = await import("@/server/notifications/runtime");
  if (workerMode() === "in-process") await startWorker();
}
