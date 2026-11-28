/**
 * PLACEHOLDER EMAIL — nothing is sent and nothing is stored.
 * Messages are only printed to the server log. Swap `send()` for a real email provider
 * (e.g. Resend) if the research team wants notifications; do not include study answers.
 */
import type { Expert } from "@/data/experts";

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function send(payload: { to: string[]; subject: string }) {
  console.info(`[email placeholder] to=${payload.to.join(", ")} subject="${payload.subject}"`);
}

export async function sendExpertRequestEmails(input: { expert: Expert; userEmail: string; userName: string | null; preferredMode: string }) {
  const { expert, userEmail, userName } = input;
  await send({ to: [expert.email], subject: `GrowTern consultation request from ${userName ?? userEmail}` });
  await send({ to: [userEmail], subject: `Request sent to ${expert.name}` });
}
