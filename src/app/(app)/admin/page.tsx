import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import AdminConsole from "@/components/admin/AdminConsole";
import { requirePageRole } from "@/lib/account";
import { getDb } from "@/server/db";
import { adminOverview, listResources } from "@/server/admin";
import { loadModel, publishedVersions } from "@/server/content";
import { PATHWAY_IDS } from "@/data/assessment/pathways";

export const metadata: Metadata = { title: "Admin console — Growtern" };

export default async function AdminPage() {
  const account = await requirePageRole(["admin", "reviewer"], "/admin");
  const db = await getDb();
  const [overview, resources, pinned] = await Promise.all([adminOverview(db), listResources(db), publishedVersions(db, PATHWAY_IDS)]);
  // Current judgements, used as the starting point for a new draft model.
  const models = await Promise.all(pinned.map((p) => loadModel(db, p.scoringModelId)));
  const templates = Object.fromEntries(
    models.map((m) => [m.pathway, { judgements: m.judgements, careerJudgements: Object.fromEntries(m.careers.map((c) => [c.id, c.judgements])) }])
  );

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={`Signed in as ${account.role}`}
        title="Admin"
        accent="console"
        description="Accounts and roles, expert verification, content and AHP model versions, notification delivery and de-identified reporting."
      />
      <AdminConsole overview={overview} resources={resources} templates={templates} role={account.role} selfId={account.id} />
    </div>
  );
}
