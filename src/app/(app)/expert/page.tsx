import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import ConsultationList from "@/components/experts/ConsultationList";
import { requirePageRole } from "@/lib/account";
import { getDb } from "@/server/db";
import { expertForAccount, listExpertRequests } from "@/server/guidance";

export const metadata: Metadata = { title: "Expert desk — Growtern" };

/** Verified experts see only requests assigned to them, and only results learners shared. */
export default async function ExpertDeskPage() {
  const account = await requirePageRole(["expert"], "/expert");
  const db = await getDb();
  const expert = await expertForAccount(db, account.id);
  const requests = expert ? await listExpertRequests(db, expert.id) : [];
  const open = requests.filter((r) => r.state === "pending" || r.state === "accepted");
  const closed = requests.filter((r) => !open.includes(r));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Expert desk"
        title={expert?.name ?? "Expert"}
        accent=""
        description={
          expert
            ? `${expert.title} · ${expert.verified ? "Verified profile" : "Waiting for administrator verification"}`
            : "Your account is not linked to an expert profile yet. Ask an administrator to link it."
        }
      />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="glass-card p-5">
          <h2 className="font-semibold mb-1">Open requests</h2>
          <p className="text-[11px] opacity-55 mb-4">Accept or decline pending requests. Mark accepted sessions completed when done. Target: respond within 2 business days.</p>
          <ConsultationList requests={open} viewer="expert" />
        </section>
        <section className="glass-card p-5">
          <h2 className="font-semibold mb-4">Closed</h2>
          <ConsultationList requests={closed} viewer="expert" />
        </section>
      </div>
    </div>
  );
}
