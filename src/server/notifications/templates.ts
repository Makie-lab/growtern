/**
 * Email templates. Contact details are resolved just before sending (ADD §5.7, §8.2), and
 * result emails contain a link to the authenticated result view, not the scores.
 */
import type { Queryable } from "@/server/db/client";
import { issueVerificationToken } from "@/server/identity";
import { ProviderError } from "./provider";

export type Template =
  | "verify_email"
  | "claim_account"
  | "assessment_result"
  | "consultation_requested_expert"
  | "consultation_requested_learner"
  | "consultation_state_changed";

export const appUrl = () => (process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const layout = (body: string) =>
  `<div style="font-family:system-ui,sans-serif;max-width:560px;line-height:1.5">${body}
<p style="color:#888;font-size:12px;margin-top:24px">Growtern · career guidance and competency assessment.
You receive this email because of activity on your Growtern account.</p></div>`;

interface Job {
  event_id: string | null;
  template: Template;
  recipient_account_id: string | null;
  recipient_expert_id: string | null;
  subject_id: string | null;
}

async function recipient(db: Queryable, job: Job): Promise<{ email: string; name: string; accountId: string }> {
  const row = job.recipient_account_id
    ? (await db.query<{ id: string; email: string; full_name: string | null }>("SELECT id, email, full_name FROM accounts WHERE id = $1::uuid", [job.recipient_account_id])).rows[0]
    : (
        await db.query<{ id: string; email: string; full_name: string | null }>(
          "SELECT a.id, a.email, e.name AS full_name FROM experts e JOIN accounts a ON a.id = e.account_id WHERE e.id = $1",
          [job.recipient_expert_id]
        )
      ).rows[0];
  // No reachable recipient is a permanent failure: send the job to the review queue.
  if (!row) throw new ProviderError("Recipient has no email account", false, 422);
  return { email: row.email, name: row.full_name ?? "there", accountId: row.id };
}

export async function render(db: Queryable, job: Job): Promise<{ to: string; subject: string; html: string }> {
  const to = await recipient(db, job);
  const hi = `<p>Hi ${escapeHtml(to.name)},</p>`;
  const url = appUrl();

  switch (job.template) {
    case "verify_email":
    case "claim_account": {
      const token = await issueVerificationToken(db, to.accountId);
      const link = `${url}/verify-email?token=${encodeURIComponent(token)}`;
      const claim = job.template === "claim_account";
      return {
        to: to.email,
        subject: claim ? "Claim your Growtern history" : "Verify your Growtern email address",
        html: layout(`${hi}<p>${
          claim
            ? "We moved your earlier Growtern prototype results to the new platform. Choose a password to claim them."
            : "Confirm this address to save assessments, view your history and contact experts."
        }</p><p><a href="${link}">${claim ? "Claim my account" : "Verify my email"}</a></p>
<p>The link expires in 24 hours. If you did not ask for this, ignore this email.</p>`),
      };
    }
    case "assessment_result":
      return {
        to: to.email,
        subject: "Your Growtern assessment result is ready",
        html: layout(`${hi}<p>Your assessment has been scored. Sign in to see your competency breakdown, career fits and suggested resources.</p>
<p><a href="${url}/assessment/result/${job.subject_id}">View my result</a></p>`),
      };
    case "consultation_requested_expert":
      return {
        to: to.email,
        subject: "New Growtern consultation request",
        html: layout(`${hi}<p>A learner sent you a consultation request. Open your expert desk to read it and respond.</p>
<p><a href="${url}/expert">Open expert desk</a></p>`),
      };
    case "consultation_requested_learner":
      return {
        to: to.email,
        subject: "Your consultation request was sent",
        html: layout(`${hi}<p>Your request was delivered to the expert. You'll get an email when they respond.</p>
<p><a href="${url}/dashboard">Track my requests</a></p>`),
      };
    case "consultation_state_changed": {
      // The state comes from the event that created the job, not the (possibly newer) current row.
      const state = (
        await db.query<{ state: string }>("SELECT data->>'state' AS state FROM outbox_events WHERE event_id = $1::uuid", [job.event_id])
      ).rows[0]?.state ?? "updated";
      return {
        to: to.email,
        subject: `Consultation request ${state}`,
        html: layout(`${hi}<p>A consultation request you're part of is now <strong>${escapeHtml(state)}</strong>.</p>
<p><a href="${url}/${job.recipient_expert_id ? "expert" : "dashboard"}">See details</a></p>`),
      };
    }
  }
}
