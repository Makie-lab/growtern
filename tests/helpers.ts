import { createDb, type Db } from "@/server/db/client";
import { migrate } from "@/server/db/migrate";
import { seedAll } from "@/server/seed";
import { getAccountById, register, type Account } from "@/server/identity";
import { loadQuestions, publishedVersions } from "@/server/content";
import { PATHWAY_IDS, type PathwayId } from "@/data/assessment/pathways";
import { ProviderError, type EmailMessage, type EmailProvider } from "@/server/notifications/provider";

export async function freshDb(): Promise<Db> {
  const db = await createDb({ dataDir: "memory://" });
  await migrate(db);
  await seedAll(db);
  return db;
}

let n = 0;
export async function learner(db: Db, verified = true): Promise<Account> {
  const email = `learner${++n}-${Date.now()}@test.invalid`;
  const { account } = await register(db, { email, password: "correct horse battery", fullName: `Learner ${n}`, privacyConsent: true });
  if (verified) await db.query("UPDATE accounts SET email_verified_at = now() WHERE id = $1::uuid", [account.id]);
  return (await getAccountById(db, account.id))!;
}

export async function accountByEmail(db: Db, email: string): Promise<Account> {
  const row = (await db.query<{ id: string }>("SELECT id FROM accounts WHERE email = $1", [email])).rows[0];
  return (await getAccountById(db, row.id))!;
}

/** Answer key for the published versions of the given pathways. */
export async function answerKey(db: Db, pathways: PathwayId[] = PATHWAY_IDS) {
  const versions = await publishedVersions(db, pathways);
  const questions = (await Promise.all(versions.map((v) => loadQuestions(db, v.assessmentVersionId)))).flat();
  const correct = Object.fromEntries(questions.map((q) => [q.id, q.answer]));
  const wrong = Object.fromEntries(questions.map((q) => [q.id, (q.answer + 1) % q.options.length]));
  return { questions, correct, wrong };
}

export const count = async (db: Db, sql: string, params: unknown[] = []) =>
  (await db.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${sql}`, params)).rows[0].n;

/** Scripted email provider: plays back a list of outcomes, then accepts. Deduplicates by idempotency key. */
export function scriptedProvider(script: (number | "timeout" | "ok")[] = []) {
  const messages = new Map<string, EmailMessage>();
  let calls = 0;
  const provider: EmailProvider & { calls: () => number; messages: Map<string, EmailMessage> } = {
    name: "scripted",
    messages,
    calls: () => calls,
    async send(m) {
      calls++;
      const step = script.shift() ?? "ok";
      if (step === "timeout") throw new ProviderError("Provider timeout", true);
      if (typeof step === "number") throw new ProviderError(`Provider returned ${step}`, step >= 500 || step === 429, step);
      if (!messages.has(m.idempotencyKey)) messages.set(m.idempotencyKey, m);
      return { messageId: `msg-${m.idempotencyKey}` };
    },
  };
  return provider;
}

export const at = (base: Date, seconds: number) => new Date(base.getTime() + seconds * 1000);

export function p95(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)];
}
