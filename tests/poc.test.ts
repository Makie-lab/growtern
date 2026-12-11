/**
 * Target test cases TC1–TC18 from the ADD, §9.4 (Proof of Concept), run against the real
 * application modules on an in-memory PostgreSQL (PGlite). `npm test`.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, describe, it } from "node:test";
import type { Db } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { openDraft, saveDraft, submitAttempt } from "@/server/assessments";
import { authorizeReport, createRequest, revokeShare, transitionRequest } from "@/server/guidance";
import { createSession, requireVerifiedLearner, resolveSession } from "@/server/identity";
import { consumeEvents, processJobs, type JobOutcome } from "@/server/notifications/worker";
import { localMailboxProvider } from "@/server/notifications/provider";
import { importLegacy } from "@/server/migration";
import type { LegacyData } from "@/server/legacyJson";
import { scoreAssessment } from "@/lib/scoring";
import { getQuestions } from "@/data/assessment";
import { PATHWAY_IDS } from "@/data/assessment/pathways";
import { accountByEmail, answerKey, at, count, freshDb, learner, p95, scriptedProvider } from "./helpers";

async function rejects(promise: Promise<unknown>, status: number, pattern?: RegExp) {
  await assert.rejects(promise, (err: unknown) => {
    assert.ok(err instanceof ApiError, `expected ApiError, got ${err}`);
    assert.equal(err.status, status, err.message);
    if (pattern) assert.match(err.message, pattern);
    return true;
  });
}

const events = (db: Db, attemptId: string) =>
  count(db, "outbox_events WHERE aggregate_id = $1::uuid AND event_type = 'AssessmentCompleted'", [attemptId]);

describe("H1: submission API, PostgreSQL, safe retries", () => {
  let db: Db;
  before(async () => (db = await freshDb()));
  after(() => db.close());

  it("TC1 submits a 200-item draft (4 pathways, all correct) and stores the scoring version", async () => {
    const me = await learner(db);
    const { correct } = await answerKey(db);
    const draft = await openDraft(db, me, PATHWAY_IDS);
    assert.equal(draft.questions.length, 200);
    assert.ok(draft.questions.every((q) => !("answer" in q)), "answer keys must not reach the client");
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct, flagged: [] });
    const out = await submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: revision });
    assert.equal(out.status, 200);
    assert.deepEqual(out.body, { attemptId: draft.id, state: "submitted", overallScore: 100 });
    const row = (await db.query<{ state: string; revision: number }>("SELECT state, revision FROM assessment_attempts WHERE id = $1::uuid", [draft.id])).rows[0];
    assert.equal(row.state, "submitted");
    assert.equal(await count(db, "attempt_pathways WHERE attempt_id = $1::uuid AND scoring_model_id IS NOT NULL", [draft.id]), 4);
  });

  it("TC2 retry with the same Idempotency-Key returns the original body; still 1 attempt and 1 event", async () => {
    const me = await learner(db);
    const { correct } = await answerKey(db, ["networking"]);
    const draft = await openDraft(db, me, ["networking"]);
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct });
    const key = randomUUID();
    const first = await submitAttempt(db, me, draft.id, key, { expectedRevision: revision });
    const retry = await submitAttempt(db, me, draft.id, key, { expectedRevision: revision });
    assert.equal(retry.replayed, true);
    assert.deepEqual(retry.body, first.body);
    assert.equal(await count(db, "assessment_attempts WHERE account_id = $1::uuid", [me.id]), 1);
    assert.equal(await events(db, draft.id), 1);
  });

  it("TC3 key reused with a different body → 409; new key on a submitted attempt → 409; no second event", async () => {
    const me = await learner(db);
    const { correct } = await answerKey(db, ["cybersecurity"]);
    const draft = await openDraft(db, me, ["cybersecurity"]);
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct });
    const key = randomUUID();
    await submitAttempt(db, me, draft.id, key, { expectedRevision: revision });
    await rejects(submitAttempt(db, me, draft.id, key, { expectedRevision: revision + 5 }), 409, /different request/);
    await rejects(submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: revision }), 409, /already submitted/);
    assert.equal(await events(db, draft.id), 1);
  });

  it("TC4 stale draft revision after an edit on another device → 409; current revision → 200", async () => {
    const me = await learner(db);
    const { wrong } = await answerKey(db, ["data-analytics"]);
    const draft = await openDraft(db, me, ["data-analytics"]);
    // Device A and device B both start at revision 0.
    const a = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: wrong });
    await rejects(saveDraft(db, me, draft.id, { expectedRevision: 0, answers: {} }), 409, /Revision conflict/);
    await rejects(submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: 0 }), 409, /Revision conflict/);
    // Same device reopening the draft resumes it (cross-device resume).
    const resumed = await openDraft(db, me, ["data-analytics"]);
    assert.equal(resumed.id, draft.id);
    assert.equal(resumed.revision, a.revision);
    const ok = await submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: a.revision });
    assert.equal(ok.body.overallScore, 0);
  });

  it("TC5 input validation and submission rules", async () => {
    const me = await learner(db);
    const { questions, wrong } = await answerKey(db, ["software-development"]);
    const draft = await openDraft(db, me, ["software-development"]);
    await rejects(submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: 0 }), 422);
    await rejects(submitAttempt(db, me, draft.id, "", { expectedRevision: 0 }), 400);
    await rejects(submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: 0, answers: {} }), 400);
    await rejects(submitAttempt(db, me, "not-a-uuid", randomUUID(), { expectedRevision: 0 }), 400);
    await rejects(saveDraft(db, me, draft.id, { expectedRevision: 0, answers: { "nw-fund-01": 0 } }), 422); // other pathway
    const one = { [questions[0].id]: wrong[questions[0].id] };
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: one });
    const ok = await submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: revision });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.overallScore, 0);
  });

  it("TC6 crash between result save and event write leaves the attempt a draft; retry succeeds", async () => {
    const me = await learner(db);
    const { correct } = await answerKey(db, ["networking"]);
    const draft = await openDraft(db, me, ["networking"]);
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct });
    const key = randomUUID();
    await assert.rejects(submitAttempt(db, me, draft.id, key, { expectedRevision: revision }, { failAfterResultSave: true }));
    const row = (await db.query<{ state: string; result: unknown }>("SELECT state, result FROM assessment_attempts WHERE id = $1::uuid", [draft.id])).rows[0];
    assert.equal(row.state, "draft");
    assert.equal(row.result, null);
    assert.equal(await events(db, draft.id), 0);
    assert.equal(await count(db, "idempotency_keys WHERE account_id = $1::uuid", [me.id]), 0);
    const retry = await submitAttempt(db, me, draft.id, key, { expectedRevision: revision });
    assert.equal(retry.status, 200);
    assert.equal(await events(db, draft.id), 1);
  });
});

describe("H2 + H5: outbox consumer, worker and email provider", () => {
  let db: Db;
  before(async () => (db = await freshDb()));
  after(() => db.close());

  async function submitted(pathway: (typeof PATHWAY_IDS)[number] = "networking") {
    const me = await learner(db);
    // The learner's own verification email is not part of the measurement.
    await consumeEvents(db);
    await db.query("UPDATE notification_jobs SET state = 'accepted', provider_message_id = NULL WHERE template = 'verify_email' AND state <> 'accepted'");
    const { correct } = await answerKey(db, [pathway]);
    const draft = await openDraft(db, me, [pathway]);
    const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct });
    await submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: revision });
    return draft.id;
  }
  /** Marks everything created so far as delivered so each test measures only its own jobs. */
  async function drainAll() {
    await consumeEvents(db);
    await db.query("UPDATE notification_jobs SET state = 'accepted', provider_message_id = NULL WHERE state <> 'accepted'");
  }

  it("TC7 the outbox consumer creates exactly one job per event; reruns create none; payload keys = [state]", async () => {
    await drainAll();
    const ids = [await submitted(), await submitted(), await submitted(), await submitted()];
    await consumeEvents(db);
    assert.equal(await count(db, "notification_jobs WHERE subject_id = ANY($1::uuid[])", [ids]), 4, "jobs = events");
    assert.equal(await consumeEvents(db), 0, "rerun creates nothing");
    for (const id of ids) {
      assert.equal(await count(db, "notification_jobs WHERE subject_id = $1::uuid AND template = 'assessment_result'", [id]), 1);
      const data = (await db.query<{ data: object }>("SELECT data FROM outbox_events WHERE aggregate_id = $1::uuid", [id])).rows[0].data;
      assert.deepEqual(Object.keys(data), ["state"]);
    }
  });

  it("TC8 results are saved while the provider fails; the worker delivers separately", async () => {
    await drainAll();
    const accepted0 = await count(db, "notification_jobs WHERE state = 'accepted' AND provider_message_id IS NOT NULL");
    for (let i = 0; i < 5; i++) await submitted();
    await consumeEvents(db);
    const provider = scriptedProvider([500]);
    const outcomes = await processJobs(db, provider);
    const tally = outcomes.reduce<Record<string, number>>((t, o) => ((t[o.outcome] = (t[o.outcome] ?? 0) + 1), t), {});
    assert.deepEqual(tally, { retry_wait: 1, accepted: 4 });
    // Jobs drained earlier have no provider id; only the 4 delivered now do.
    assert.equal(await count(db, "notification_jobs WHERE state = 'accepted' AND provider_message_id IS NOT NULL"), 4 + accepted0);
    assert.equal(await count(db, "notification_jobs WHERE state = 'retry_wait' AND last_error LIKE '%500%'"), 1);
  });

  it("TC9 retries 500, timeout and 429 with exponential back-off (30 s, 60 s, 120 s)", async () => {
    await drainAll();
    await submitted();
    await consumeEvents(db);
    const provider = scriptedProvider([500, "timeout", 429, "ok"]);
    const t0 = new Date();
    const seen: JobOutcome[] = [];
    const delays: number[] = [];
    let now = t0;
    for (const wait of [0, 30, 60, 120]) {
      now = at(now, wait);
      // One second early: nothing is due yet.
      if (wait) assert.equal((await processJobs(db, provider, { now: at(now, -1) })).length, 0);
      const [o] = await processJobs(db, provider, { now });
      seen.push(o.outcome);
      if (wait) delays.push(wait);
    }
    assert.deepEqual(seen, ["retry_wait", "retry_wait", "retry_wait", "accepted"]);
    assert.deepEqual(delays, [30, 60, 120]);
  });

  it("TC10 five failures, or one permanent 400, move a job to administrator review", async () => {
    await drainAll();
    await submitted();
    await consumeEvents(db);
    const provider = scriptedProvider([503, 503, 503, 503, 503]);
    let now = new Date();
    const seen: JobOutcome[] = [];
    for (let i = 0; i < 5; i++) {
      const [o] = await processJobs(db, provider, { now });
      seen.push(o.outcome);
      now = at(now, 3600);
    }
    assert.deepEqual(seen, ["retry_wait", "retry_wait", "retry_wait", "retry_wait", "review"]);

    await submitted();
    await consumeEvents(db);
    const [permanent] = await processJobs(db, scriptedProvider([400]), { now: at(now, 3600) });
    assert.equal(permanent.outcome, "review");
    assert.equal(await count(db, "notification_jobs WHERE state = 'review'"), 2);
  });

  it("TC11 a worker that dies after the provider accepted is re-claimed after the lease; one message only", async () => {
    await drainAll();
    await submitted();
    await consumeEvents(db);
    const provider = localMailboxProvider(db, 0);
    const before = await count(db, "local_mailbox");
    const t0 = new Date();
    const [first] = await processJobs(db, provider, { now: t0, crashAfterSend: () => true });
    assert.equal(first.outcome, "crashed");
    assert.equal((await processJobs(db, provider, { now: at(t0, 10) })).length, 0, "no re-claim inside the 60 s lease");
    const [again] = await processJobs(db, provider, { now: at(t0, 61) });
    assert.equal(again.outcome, "accepted");
    assert.equal((await count(db, "local_mailbox")) - before, 1, "provider holds one message");
  });
});

describe("H3: sessions, roles, ownership, sharing", () => {
  let db: Db;
  before(async () => (db = await freshDb()));
  after(() => db.close());

  it("TC12 session verification and role check on submit", async () => {
    const me = await learner(db);
    const token = await createSession(db, me.id);
    assert.equal((await resolveSession(db, token))?.id, me.id);
    assert.equal(await resolveSession(db, null), null, "no session → 401");
    assert.equal(await resolveSession(db, token.slice(0, -2) + "xx"), null, "tampered → 401");
    const expired = await createSession(db, me.id, -1);
    assert.equal(await resolveSession(db, expired), null, "expired → 401");

    const expert = await accountByEmail(db, "maria.santos@example.com");
    assert.throws(() => requireVerifiedLearner(expert), (e: unknown) => e instanceof ApiError && e.status === 403);

    const other = await learner(db);
    const draft = await openDraft(db, other, ["networking"]);
    await rejects(submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: 0 }), 404);
    await rejects(saveDraft(db, me, draft.id, { expectedRevision: 0, answers: {} }), 404);
  });

  async function submittedBy(owner: Awaited<ReturnType<typeof learner>>) {
    const { correct } = await answerKey(db, ["data-analytics"]);
    const draft = await openDraft(db, owner, ["data-analytics"]);
    const { revision } = await saveDraft(db, owner, draft.id, { expectedRevision: 0, answers: correct });
    await submitAttempt(db, owner, draft.id, randomUUID(), { expectedRevision: revision });
    return draft.id;
  }

  it("TC13 report access by ownership: 401 anonymous, 404 other learner, 200 owner, 403 admin", async () => {
    const owner = await learner(db);
    const id = await submittedBy(owner);
    await rejects(authorizeReport(db, null, id), 401);
    await rejects(authorizeReport(db, await learner(db), id), 404);
    assert.equal((await authorizeReport(db, owner, id)).id, id);
    await rejects(authorizeReport(db, await accountByEmail(db, "admin@growtern.local"), id), 403);
    assert.equal(await count(db, "access_audit WHERE resource_id = $1 AND action = 'report.read'", [id]), 4, "every decision audited");
  });

  it("TC14 expert access follows explicit sharing and revocation; every decision audited", async () => {
    const owner = await learner(db);
    const id = await submittedBy(owner);
    const expert = await accountByEmail(db, "maria.santos@example.com");
    const admin = await accountByEmail(db, "admin@growtern.local");
    await rejects(authorizeReport(db, expert, id), 403);
    // Requests only go to verified experts.
    await rejects(createRequest(db, owner, { expertId: "da-maria-santos", message: "Please review my result", preferredMode: "Online", shareAttemptId: id }), 422);
    await db.query("UPDATE experts SET verified_at = now(), verified_by = $1::uuid WHERE id = 'da-maria-santos'", [admin.id]);
    const { shareId } = await createRequest(db, owner, { expertId: "da-maria-santos", message: "Please review my result", preferredMode: "Online", shareAttemptId: id });
    assert.equal((await authorizeReport(db, expert, id)).id, id);
    await revokeShare(db, owner, shareId!);
    await rejects(authorizeReport(db, expert, id), 403);
    const audits = await db.query<{ decision: string }>("SELECT decision FROM access_audit WHERE resource_id = $1 AND action = 'report.read'", [id]);
    assert.equal(audits.rows.length, 3);
    assert.equal(audits.rows.filter((r) => r.decision === "deny").length, 2);
  });

  it("consultation lifecycle: pending → accepted → completed; learner cancel; terminal states are final", async () => {
    const owner = await learner(db);
    const expert = await accountByEmail(db, "maria.santos@example.com");
    const { id } = await createRequest(db, owner, { expertId: "da-maria-santos", message: "Career advice please", preferredMode: "Online" });
    await rejects(transitionRequest(db, owner, id, { to: "accepted" }), 409);
    await rejects(transitionRequest(db, await learner(db), id, { to: "cancelled" }), 404);
    assert.equal((await transitionRequest(db, expert, id, { to: "accepted" })).state, "accepted");
    assert.equal((await transitionRequest(db, expert, id, { to: "completed" })).state, "completed");
    await rejects(transitionRequest(db, owner, id, { to: "cancelled" }), 409, /already completed/);
    assert.equal(await count(db, "expert_request_transitions WHERE request_id = $1::uuid AND actor_id IS NOT NULL", [id]), 3);
  });
});

describe("H4: prototype JSON → Canonical Data Model", () => {
  let db: Db;
  before(async () => (db = await freshDb()));
  after(() => db.close());

  /** A prototype-shaped snapshot with real scores plus planted bad records. */
  function snapshot(): { data: LegacyData; valid: { profiles: number; attempts: number; requests: number } } {
    const users = [randomUUID(), randomUUID()];
    const profiles = users.map((id, i) => ({
      user_id: id, email: `legacy${i}-${id.slice(0, 6)}@test.invalid`, full_name: `Legacy ${i}`, user_type: "student",
      school_or_company: null, city: null, created_at: "2026-11-01T00:00:00.000Z", updated_at: "2026-11-01T00:00:00.000Z",
    }));
    const attempt = (user: string, pathways: string[], pick: "correct" | "first") => {
      const qs = getQuestions(pathways as never);
      const answers = Object.fromEntries(qs.map((q) => [q.id, pick === "correct" ? q.answer : 0]));
      const result = scoreAssessment(pathways as never, qs, answers);
      return {
        id: randomUUID(), user_id: user, pathways, answers, result, overall_score: result.overallScore,
        career_id: result.careerPath.primary.id, career_title: result.careerPath.primary.title, duration_seconds: 600,
        created_at: "2026-11-02T00:00:00.000Z",
      };
    };
    const attempts = [
      attempt(users[0], ["networking"], "correct"),
      attempt(users[0], PATHWAY_IDS, "first"),
      attempt(users[1], ["cybersecurity", "data-analytics"], "first"),
    ];
    const planted = { ...attempt(users[1], ["networking"], "first"), overall_score: 99.9 };
    const orphan = attempt(randomUUID(), ["networking"], "first");
    const unknownPathway = { ...attempt(users[0], ["networking"], "first"), pathways: ["web3"] };
    const outOfRange = { ...attempt(users[0], ["networking"], "first"), answers: { "nw-fund-01": 9 } };
    const request = (status: string, expert = "nw-ramon-garcia") => ({
      id: randomUUID(), user_id: users[0], expert_id: expert, pathway: "networking", attempt_id: attempts[0].id,
      preferred_mode: "Online", message: "Please review my networking result", status, created_at: "2026-11-03T00:00:00.000Z",
    });
    const dupA = { ...profiles[0], user_id: randomUUID(), email: "dup@test.invalid" };
    const dupB = { ...profiles[0], user_id: randomUUID(), email: "DUP@test.invalid" };
    const badEmail = { ...profiles[0], user_id: randomUUID(), email: "not-an-email" };
    return {
      data: {
        profiles: [...profiles, dupA, dupB, badEmail],
        attempts: [...attempts, planted, orphan, unknownPathway, outOfRange],
        expertRequests: [request("pending"), request("bogus"), request("pending", "no-such-expert")],
        outbox: [{ id: randomUUID() }, { id: randomUUID() }],
      },
      valid: { profiles: 2, attempts: 3, requests: 1 },
    };
  }

  it("TC15 loads and re-scores valid records, holds planted bad records, never queues the old outbox", async () => {
    const { data, valid } = snapshot();
    const jobsBefore = await count(db, "notification_jobs");
    const eventsBefore = await count(db, "outbox_events");
    const report = await importLegacy(db, data);
    assert.equal(report.profiles.loaded, valid.profiles);
    assert.equal(report.attempts.loaded, valid.attempts);
    assert.equal(report.requests.loaded, valid.requests);
    assert.equal(report.attempts.mismatches, 1, "planted 99.9 score rejected");
    assert.equal(report.exceptions, 3 + 4 + 2);
    assert.equal(report.outboxSkipped, 2);
    assert.equal(await count(db, "notification_jobs"), jobsBefore);
    assert.equal(await count(db, "outbox_events"), eventsBefore, "migration emits no events");
    assert.equal(await count(db, "accounts WHERE legacy_unclaimed AND email_verified_at IS NULL AND password_hash IS NULL"), valid.profiles);
    assert.equal(
      await count(db, "assessment_attempts a WHERE NOT EXISTS (SELECT 1 FROM accounts c WHERE c.id = a.account_id)"),
      0,
      "no orphan keys"
    );
  });

  it("TC16 LegacyKeyMap preserves original ids; re-running the import loads nothing twice", async () => {
    const { data } = snapshot();
    const report = await importLegacy(db, data);
    const rows = (await db.query<{ legacy_id: string; new_id: string }>("SELECT legacy_id, new_id FROM legacy_key_map WHERE batch_id = $1::uuid", [report.batchId])).rows;
    assert.equal(rows.length, report.profiles.loaded + report.attempts.loaded + report.requests.loaded);
    assert.ok(rows.every((r) => r.legacy_id === r.new_id));
    for (const p of data.profiles.slice(0, 2)) assert.equal(await count(db, "accounts WHERE id = $1::uuid", [p.user_id]), 1);
    const again = await importLegacy(db, data);
    assert.equal(again.profiles.loaded + again.attempts.loaded + again.requests.loaded, 0);
    assert.equal(again.alreadyMapped, rows.length);
  });
});

describe("Domain checks and performance", () => {
  let db: Db;
  before(async () => (db = await freshDb()));
  after(() => db.close());

  it("TC17 question bank and all AHP matrices: 50 per pathway, 200 unique, valid keys, 16 matrices CR < 0.1", async () => {
    const { questions } = await answerKey(db);
    for (const p of PATHWAY_IDS) assert.equal(questions.filter((q) => q.pathway === p).length, 50);
    assert.equal(new Set(questions.map((q) => q.id)).size, 200);
    assert.ok(questions.every((q) => q.answer >= 0 && q.answer < q.options.length));
    const models = (await db.query<{ model: { consistencyRatio: number; careers: { consistencyRatio: number }[] } }>(
      "SELECT model FROM scoring_models WHERE status = 'published'"
    )).rows;
    const crs = models.flatMap((m) => [m.model.consistencyRatio, ...m.model.careers.map((c) => c.consistencyRatio)]);
    assert.equal(crs.length, 16);
    assert.ok(Math.max(...crs) < 0.1, `max CR ${Math.max(...crs)}`);
  });

  it("published versions are immutable and publishing needs CR < 0.10 and a second reviewer", async () => {
    await assert.rejects(db.query("UPDATE scoring_models SET max_consistency_ratio = 0.05 WHERE status = 'published'"), /immutable/);
    await assert.rejects(db.query("DELETE FROM assessment_questions WHERE question_id = 'nw-fund-01'"), /immutable/);
    const { createModelDraft, publishDraft, loadModel, publishedVersions } = await import("@/server/content");
    const [v] = await publishedVersions(db, ["networking"]);
    const current = await loadModel(db, v.scoringModelId);
    const careers = Object.fromEntries(current.careers.map((c) => [c.id, c.judgements]));
    const reviewer = await accountByEmail(db, "reviewer@growtern.local");
    const admin = await accountByEmail(db, "admin@growtern.local");
    // Wildly inconsistent judgements: CR far above 0.10.
    const bad = await createModelDraft(db, admin.id, "networking", [[9, 1 / 9, 9, 1 / 9], [9, 1 / 9, 9], [9, 1 / 9], [9]], careers);
    await rejects(db.transaction((tx) => publishDraft(tx, reviewer.id, "scoring_model", bad.id)), 422);
    const good = await createModelDraft(db, reviewer.id, "networking", current.judgements, careers);
    await rejects(db.transaction((tx) => publishDraft(tx, reviewer.id, "scoring_model", good.id)), 403);
    const other = await createModelDraft(db, admin.id, "networking", current.judgements, careers);
    await db.transaction((tx) => publishDraft(tx, reviewer.id, "scoring_model", other.id));
    const [after] = await publishedVersions(db, ["networking"]);
    assert.equal(after.scoringModelId, other.id);
    assert.equal(await count(db, "scoring_models WHERE id = $1 AND status = 'retired'", [v.scoringModelId]), 1);
  });

  it("TC18 100 × 200-item submissions (20 learners × 5): p95 < 5000 ms (indicative only)", async () => {
    const { correct } = await answerKey(db);
    const timings: number[] = [];
    for (let l = 0; l < 20; l++) {
      const me = await learner(db);
      for (let i = 0; i < 5; i++) {
        const draft = await openDraft(db, me, PATHWAY_IDS);
        const { revision } = await saveDraft(db, me, draft.id, { expectedRevision: 0, answers: correct });
        const t = performance.now();
        await submitAttempt(db, me, draft.id, randomUUID(), { expectedRevision: revision });
        timings.push(performance.now() - t);
      }
    }
    const value = p95(timings);
    console.info(`    TC18 p95 = ${value.toFixed(1)} ms over ${timings.length} submissions`);
    assert.ok(value < 5000);
  });
});
