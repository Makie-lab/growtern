/**
 * PLACEHOLDER E-MAIL: nothing is sent. Used only by the consultation requests of the
 * Experts page (while STUDY_MODE=on, only after the respondent has submitted Questionnaire A). The server log shows
 * that a message would be sent, without the addresses or the message text.
 * During the study the system sends no e-mails, and no e-mail ever carries answers or results.
 */
import type { Expert } from "@/data/experts";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function send(payload: { to: string[]; subject: string; html: string }) {
  console.info(`[e-mail placeholder] ${payload.to.length} recipient(s), subject "${payload.subject.replace(/from .*/, "from a user")}"`);
}

export async function sendExpertRequestEmails(input: {
  expert: Expert;
  userEmail: string;
  userName: string | null;
  message: string;
  preferredMode: string;
}) {
  const { expert, userEmail, userName, message, preferredMode } = input;
  const who = escapeHtml(userName ?? userEmail);
  await send({
    to: [expert.email],
    subject: `GrowTern consultation request from ${userName ?? userEmail}`,
    html: `<p><strong>${who}</strong> (${escapeHtml(userEmail)}) requests a ${escapeHtml(preferredMode)} session.</p>
<blockquote>${escapeHtml(message).replace(/\n/g, "<br/>")}</blockquote>`,
  });
  await send({
    to: [userEmail],
    subject: `Request sent to ${expert.name}`,
    html: `<p>Hi ${who}, your request was sent to ${escapeHtml(expert.name)} (${escapeHtml(expert.location)}).</p>`,
  });
}
