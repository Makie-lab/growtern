/**
 * Outbox consumer + notification worker (ADD §6.6.2, §8.2, §8.4, ADR-04, ADR-05; POC H2, H5).
 *
 * consumeEvents: committed outbox events → notification jobs + a consumer receipt, in one
 *   transaction. The receipt (consumer, eventId) makes reruns create nothing new (TC7).
 * processJobs: claims due jobs with a 60 s lease (FOR UPDATE SKIP LOCKED), sends OUTSIDE any
 *   transaction, then records the outcome. Retryable failures back off 30 s, 60 s, 120 s, …;
 *   a fifth failure or a permanent 4xx moves the job to the administrator review queue (TC9–TC10).
 *   A worker that dies after the provider accepted leaves the lease to expire; the re-claim
 *   re-sends with the same idempotency key, so the provider keeps one message (TC11).
 */
import type { Db, Queryable } from "@/server/db/client";
import type { EventType } from "@/server/events";
import { ProviderError, type EmailProvider } from "./provider";
import { render, type Template } from "./templates";

export const CONSUMER = "notifications";
export const LEASE_SECONDS = 60;
export const MAX_ATTEMPTS = 5;
export const BASE_DELAY_SECONDS = 30;

export const backoffSeconds = (attempt: number) => BASE_DELAY_SECONDS * 2 ** (attempt - 1);

interface EventRow {
  event_id: string;
  event_type: EventType;
  aggregate_id: string;
  data: Record<string, string>;
}

interface PlannedJob {
  template: Template;
  accountId?: string | null;
  expertId?: string | null;
  subjectId: string;
}

async function planJobs(tx: Queryable, e: EventRow): Promise<PlannedJob[]> {
  switch (e.event_type) {
    case "AccountRegistered":
      return [{ template: e.data.state === "unclaimed" ? "claim_account" : "verify_email", accountId: e.aggregate_id, subjectId: e.aggregate_id }];
    case "AssessmentCompleted": {
      const owner = (await tx.query<{ account_id: string }>("SELECT account_id FROM assessment_attempts WHERE id = $1::uuid", [e.aggregate_id])).rows[0];
      return owner ? [{ template: "assessment_result", accountId: owner.account_id, subjectId: e.aggregate_id }] : [];
    }
    case "ConsultationRequested":
    case "ConsultationStateChanged": {
      const r = (
        await tx.query<{ learner_id: string; expert_id: string }>("SELECT learner_id, expert_id FROM expert_requests WHERE id = $1::uuid", [e.aggregate_id])
      ).rows[0];
      if (!r) return [];
      if (e.event_type === "ConsultationRequested") {
        return [
          { template: "consultation_requested_expert", expertId: r.expert_id, subjectId: e.aggregate_id },
          { template: "consultation_requested_learner", accountId: r.learner_id, subjectId: e.aggregate_id },
        ];
      }
      // Cancellations are news for the expert; every other change is news for the learner.
      return [
        e.data.state === "cancelled"
          ? { template: "consultation_state_changed", expertId: r.expert_id, subjectId: e.aggregate_id }
          : { template: "consultation_state_changed", accountId: r.learner_id, subjectId: e.aggregate_id },
      ];
    }
    default:
      return [];
  }
}

/** Turns unprocessed outbox events into notification jobs. Returns the number of jobs created. */
export async function consumeEvents(db: Db, batch = 50): Promise<number> {
  let created = 0;
  const pending = (
    await db.query<{ event_id: string }>(
      `SELECT e.event_id FROM outbox_events e
        WHERE NOT EXISTS (SELECT 1 FROM consumer_receipts r WHERE r.consumer = $1 AND r.event_id = e.event_id)
        ORDER BY e.occurred_at LIMIT $2`,
      [CONSUMER, batch]
    )
  ).rows;
  for (const { event_id } of pending) {
    created += await db.transaction(async (tx) => {
      // The receipt is written first: a second consumer waits on its unique key, then skips (ON CONFLICT).
      // No row lock on outbox_events is needed, so the worker role only needs SELECT there.
      const receipt = await tx.query(
        "INSERT INTO consumer_receipts (consumer, event_id) VALUES ($1, $2::uuid) ON CONFLICT DO NOTHING RETURNING event_id",
        [CONSUMER, event_id]
      );
      if (!receipt.rows.length) return 0; // already processed
      const event = (
        await tx.query<EventRow>("SELECT event_id, event_type, aggregate_id, data FROM outbox_events WHERE event_id = $1::uuid", [event_id])
      ).rows[0];
      let n = 0;
      for (const job of await planJobs(tx, event)) {
        const res = await tx.query(
          `INSERT INTO notification_jobs (event_id, template, recipient_account_id, recipient_expert_id, subject_id)
           VALUES ($1::uuid, $2, $3::uuid, $4, $5::uuid) ON CONFLICT DO NOTHING RETURNING id`,
          [event_id, job.template, job.accountId ?? null, job.expertId ?? null, job.subjectId]
        );
        n += res.rows.length;
      }
      return n;
    });
  }
  return created;
}

export interface JobRow {
  id: string;
  event_id: string | null;
  template: Template;
  recipient_account_id: string | null;
  recipient_expert_id: string | null;
  subject_id: string | null;
  attempts: number;
}

export type JobOutcome = "accepted" | "retry_wait" | "review" | "crashed";

export interface ProcessOptions {
  now?: Date;
  batch?: number;
  /** Test hook for TC11: simulate the worker dying after the provider accepted. */
  crashAfterSend?: (job: JobRow) => boolean;
}

/** Claims due jobs (including ones whose lease expired) and marks them processing. */
export async function claimJobs(db: Queryable, now: Date, batch: number): Promise<JobRow[]> {
  return (
    await db.query<JobRow>(
      `UPDATE notification_jobs j
          SET state = 'processing', attempts = j.attempts + 1,
              lease_until = $1::timestamptz + make_interval(secs => $3), updated_at = $1::timestamptz
        WHERE j.id IN (
          SELECT id FROM notification_jobs
           WHERE (state IN ('pending', 'retry_wait') AND next_attempt_at <= $1::timestamptz)
              OR (state = 'processing' AND lease_until < $1::timestamptz)
           ORDER BY next_attempt_at
           LIMIT $2
           FOR UPDATE SKIP LOCKED)
        RETURNING j.id, j.event_id, j.template, j.recipient_account_id, j.recipient_expert_id, j.subject_id, j.attempts`,
      [now.toISOString(), batch, LEASE_SECONDS]
    )
  ).rows;
}

export async function processJobs(db: Db, provider: EmailProvider, options: ProcessOptions = {}): Promise<{ id: string; outcome: JobOutcome }[]> {
  const now = options.now ?? new Date();
  const jobs = await claimJobs(db, now, options.batch ?? 20);
  const outcomes: { id: string; outcome: JobOutcome }[] = [];

  for (const job of jobs) {
    try {
      const message = await render(db, job);
      const { messageId } = await provider.send({ ...message, idempotencyKey: job.id });
      if (options.crashAfterSend?.(job)) {
        outcomes.push({ id: job.id, outcome: "crashed" });
        continue; // the lease stays; nothing recorded
      }
      await db.query(
        `UPDATE notification_jobs SET state = 'accepted', provider_message_id = $2, lease_until = NULL, last_error = NULL,
                updated_at = $3::timestamptz WHERE id = $1::uuid`,
        [job.id, messageId, now.toISOString()]
      );
      outcomes.push({ id: job.id, outcome: "accepted" });
    } catch (err) {
      const retryable = err instanceof ProviderError ? err.retryable : true;
      const toReview = !retryable || job.attempts >= MAX_ATTEMPTS;
      const reason = (err instanceof Error ? err.message : "Unknown error").slice(0, 300);
      await db.query(
        `UPDATE notification_jobs
            SET state = $2, lease_until = NULL, last_error = $3, updated_at = $4::timestamptz,
                next_attempt_at = $4::timestamptz + make_interval(secs => $5)
          WHERE id = $1::uuid`,
        [job.id, toReview ? "review" : "retry_wait", reason, now.toISOString(), toReview ? 0 : backoffSeconds(job.attempts)]
      );
      outcomes.push({ id: job.id, outcome: toReview ? "review" : "retry_wait" });
    }
  }
  return outcomes;
}

/** Administrator action: return a reviewed job to the queue. */
export async function requeueJob(db: Queryable, jobId: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(jobId)) return false;
  const res = await db.query(
    `UPDATE notification_jobs SET state = 'pending', attempts = 0, next_attempt_at = now(), last_error = NULL, updated_at = now()
      WHERE id = $1::uuid AND state = 'review' RETURNING id`,
    [jobId]
  );
  return res.rows.length > 0;
}

// ── Long-running loop ─────────────────────────────────────────────────────

export interface WorkerHandle {
  stop(): Promise<void>;
  lastTickAt: () => Date | null;
}

export function startWorkerLoop(db: Db, provider: EmailProvider, intervalMs = Number(process.env.WORKER_INTERVAL_MS ?? 2000)): WorkerHandle {
  let running = false;
  let stopped = false;
  let last: Date | null = null;
  const tick = async () => {
    if (running || stopped) return;
    running = true;
    try {
      await consumeEvents(db);
      const outcomes = await processJobs(db, provider);
      for (const o of outcomes) if (o.outcome !== "accepted") console.warn(`[worker] job ${o.id} → ${o.outcome}`);
      last = new Date();
    } catch (err) {
      console.error("[worker] tick failed", err instanceof Error ? err.message : err);
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, intervalMs);
  void tick();
  return {
    lastTickAt: () => last,
    async stop() {
      stopped = true;
      clearInterval(timer);
      while (running) await new Promise((r) => setTimeout(r, 50));
    },
  };
}
