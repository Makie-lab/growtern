import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import { requirePageRole } from "@/lib/account";
import { getDb } from "@/server/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Local mailbox — Growtern" };

/**
 * Local stand-in for an email provider's inbox (EMAIL_PROVIDER=local). Hidden when a real provider is configured.
 * Like Mailpit's web UI, it shows every message sent on this machine.
 */
export default async function MailboxPage() {
  if ((process.env.EMAIL_PROVIDER ?? "local") !== "local") notFound();
  // Open during development; in a production build only administrators may read it.
  if (process.env.NODE_ENV === "production") await requirePageRole(["admin"], "/dev/mailbox");
  const db = await getDb();
  const messages = (
    await db.query<{ id: string; to_address: string; subject: string; html: string; received_at: Date | string }>(
      "SELECT id, to_address, subject, html, received_at FROM local_mailbox ORDER BY received_at DESC LIMIT 50"
    )
  ).rows;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Development only"
        title="Local"
        accent="mailbox"
        description="Emails the notification worker delivered through the local provider. Refresh to see new messages."
      />
      {messages.length === 0 && <p className="glass-card p-6 text-sm opacity-60">No messages yet.</p>}
      {messages.map((m) => (
        <article key={m.id} className="glass-card p-5 space-y-2">
          <div className="flex flex-wrap justify-between gap-2 text-xs">
            <span className="font-semibold">{m.subject}</span>
            <span className="opacity-55">
              to {m.to_address} · {new Date(m.received_at).toLocaleString("en-PH", { timeZone: "Asia/Manila" })}
            </span>
          </div>
          {/* Rendered in a sandboxed frame; links open in a new tab. */}
          <iframe
            title={m.subject}
            sandbox="allow-popups allow-popups-to-escape-sandbox"
            srcDoc={`<base target="_blank">${m.html}`}
            className="w-full h-56 bg-white border border-[var(--hairline)]"
          />
        </article>
      ))}
    </div>
  );
}
