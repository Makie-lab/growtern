/**
 * Swappable email provider adapters (ADD §7.8, §8.4, ADR-11).
 *
 * - local: writes to the `local_mailbox` table and shows it at /dev/mailbox. Honours the
 *   idempotency key, so a re-sent job never creates a second message (TC11).
 * - smtp:  sends through any SMTP server, e.g. Mailpit in Docker Compose (http://localhost:8025).
 */
import type { Queryable } from "@/server/db/client";

export class ProviderError extends Error {
  constructor(
    message: string,
    /** true for 5xx, 429 and timeouts; false for permanent 4xx rejections. */
    public readonly retryable: boolean,
    public readonly status?: number
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  /** Stable per notification job; providers that support it deduplicate on it. */
  idempotencyKey: string;
}

export interface EmailProvider {
  name: string;
  send(message: EmailMessage): Promise<{ messageId: string }>;
}

export function localMailboxProvider(db: Queryable, failRate = Number(process.env.EMAIL_LOCAL_FAIL_RATE ?? 0)): EmailProvider {
  return {
    name: "local",
    async send(m) {
      // Optional fault injection to watch retries and the review queue locally.
      if (failRate > 0 && Math.random() < failRate) throw new ProviderError("Simulated provider outage (503)", true, 503);
      await db.query(
        `INSERT INTO local_mailbox (idempotency_key, to_address, subject, html) VALUES ($1, $2, $3, $4)
         ON CONFLICT (idempotency_key) DO NOTHING`,
        [m.idempotencyKey, m.to, m.subject, m.html]
      );
      const row = (await db.query<{ id: string }>("SELECT id FROM local_mailbox WHERE idempotency_key = $1", [m.idempotencyKey])).rows[0];
      return { messageId: `local-${row.id}` };
    },
  };
}

export async function smtpProvider(url = process.env.SMTP_URL ?? "smtp://localhost:1025"): Promise<EmailProvider> {
  const nodemailer = await import("nodemailer");
  const transport = nodemailer.createTransport(url);
  const from = process.env.EMAIL_FROM ?? "Growtern <no-reply@growtern.local>";
  return {
    name: "smtp",
    async send(m) {
      try {
        const info = await transport.sendMail({
          from,
          to: m.to,
          subject: m.subject,
          html: m.html,
          messageId: `<${m.idempotencyKey}@growtern.local>`,
          headers: { "X-Idempotency-Key": m.idempotencyKey },
        });
        return { messageId: info.messageId };
      } catch (err) {
        const code = (err as { responseCode?: number }).responseCode;
        // SMTP 5xx = permanent rejection; connection errors and 4xx are temporary.
        throw new ProviderError(err instanceof Error ? err.message : "SMTP error", !(code && code >= 500), code);
      }
    },
  };
}

export async function providerFromEnv(db: Queryable): Promise<EmailProvider> {
  return (process.env.EMAIL_PROVIDER ?? "local") === "smtp" ? smtpProvider() : localMailboxProvider(db);
}
