import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import ExpertCard from "@/components/experts/ExpertCard";
import { getDb } from "@/server/db";
import { listExperts } from "@/server/guidance";
import { pathways } from "@/data/assessment/pathways";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Experts in the Philippines — Growtern",
  description: "Verified Philippines-based experts for Data Analytics, Software Development, Networking and Cybersecurity.",
};

export default async function ExpertsPage() {
  // Only experts an administrator has verified are listed (ADD §5.2 Expert directory).
  const experts = await listExperts(await getDb(), { verifiedOnly: true });
  return (
    <div>
      <PageHeader
        eyebrow="Expert guidance"
        title="Experts in the"
        accent="Philippines"
        description="Verified practitioners based across the Philippines. Send a consultation request from your personal account."
      />
      <div className="space-y-12">
        {pathways.map((p) => {
          const list = experts.filter((e) => e.pathway === p.id);
          return (
            <section key={p.id} id={p.id} className="section-scroll">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${p.color}1f`, color: p.color }}>
                  <PathwayIcon icon={p.icon} size={16} />
                </span>
                {p.name}
              </h2>
              {list.length === 0 ? (
                <p className="glass-card p-5 text-sm opacity-60">No verified expert for this pathway yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {list.map((e) => (
                    <ExpertCard key={e.id} expert={e} color={p.color} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
