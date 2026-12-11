/**
 * Least-privilege roles (db/migrations/002_roles.sql): the notification worker can do its whole
 * job as `growtern_worker`, and cannot read answers, results or password hashes.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import { createDb, type Db, type Queryable } from "@/server/db/client";
import { migrate } from "@/server/db/migrate";
import { seedAll } from "@/server/seed";
import { openDraft, saveDraft, submitAttempt } from "@/server/assessments";
import { createRequest } from "@/server/guidance";
import { consumeEvents, processJobs } from "@/server/notifications/worker";
import { localMailboxProvider } from "@/server/notifications/provider";
import { answerKey, learner } from "./helpers";

/** Wraps a db so every statement runs as the given role. */
function asRole(db: Db, role: string): Db {
  const wrap = (q: Queryable): Queryable => ({
    query: async (sql, params) => {
      await q.query(`SET ROLE ${role}`);
      try {
        return await q.query(sql, params);
      } finally {
        await q.query("RESET ROLE");
      }
    },
  });
  return { ...db, query: wrap(db).query, transaction: (fn) => db.transaction((tx) => fn(wrap(tx))) };
}

describe("database roles", () => {
  let db: Db;
  before(async () => {
    db = await createDb({ dataDir: "memory://" });
    await db.query("CREATE ROLE growtern_app NOLOGIN");
    await db.query("CREATE ROLE growtern_worker NOLOGIN");
    await migrate(db);
    await seedAll(db);
  });
  after(() => db.close());

  it("the worker role delivers every notification type", async () => {
    const app = asRole(db, "growtern_app");
    const me = await learner(app);
    const { correct } = await answerKey(app, ["networking"]);
    const draft = await openDraft(app, me, ["networking"]);
    const { revision } = await saveDraft(app, me, draft.id, { expectedRevision: 0, answers: correct });
    await submitAttempt(app, me, draft.id, randomUUID(), { expectedRevision: revision });
    await db.query("UPDATE experts SET verified_at = now() WHERE id = 'nw-ramon-garcia'");
    await createRequest(app, me, { expertId: "nw-ramon-garcia", message: "Please review my result", preferredMode: "Online" });

    const worker = asRole(db, "growtern_worker");
    assert.ok((await consumeEvents(worker)) >= 4);
    const outcomes = await processJobs(worker, localMailboxProvider(worker, 0));
    assert.ok(outcomes.length >= 4);
    assert.ok(outcomes.every((o) => o.outcome === "accepted"), JSON.stringify(outcomes));
  });

  it("the worker role cannot read answers, results or password hashes", async () => {
    const worker = asRole(db, "growtern_worker");
    await assert.rejects(worker.query("SELECT selected_option FROM attempt_answers LIMIT 1"), /permission denied/);
    await assert.rejects(worker.query("SELECT result FROM assessment_attempts LIMIT 1"), /permission denied/);
    await assert.rejects(worker.query("SELECT password_hash FROM accounts LIMIT 1"), /permission denied/);
    await assert.rejects(worker.query("SELECT message FROM expert_requests LIMIT 1"), /permission denied/);
  });

  it("the application role cannot rewrite the audit trail", async () => {
    const app = asRole(db, "growtern_app");
    await app.query("INSERT INTO access_audit (action, resource_type, decision) VALUES ('test', 'test', 'allow')");
    await assert.rejects(app.query("DELETE FROM access_audit"), /permission denied/);
    await assert.rejects(app.query("UPDATE access_audit SET decision = 'deny'"), /permission denied/);
  });
});
