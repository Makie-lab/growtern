import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BarChart3, Code2, Network, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import ExpertCard from "@/components/experts/ExpertCard";
import { studyMode } from "@/lib/study/settings";
import { expertPathways, expertsFor } from "@/data/experts";

export const metadata: Metadata = {
  title: "Experts in the Philippines — GrowTern",
  description: "Two Philippines-based experts for each pathway: Data Analytics, Software Development, Networking and Cybersecurity.",
};

export const dynamic = "force-dynamic";

const icons = { BarChart3, Code2, Network, ShieldCheck };

export default function ExpertsPage() {
  // Hidden and unreachable during the study (STUDY_MODE=on); see Phase 2, item E6.
  if (studyMode()) notFound();
  return (
    <div>
      <PageHeader
        eyebrow="Expert guidance"
        title="Experts in the"
        accent="Philippines"
        description="Two practitioners per pathway, based across the Philippines. Send a consultation request from your personal account."
      />
      <div className="space-y-12">
        {expertPathways.map((p) => {
          const Icon = icons[p.icon];
          return (
            <section key={p.id} id={p.id} className="section-scroll">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${p.color}1f`, color: p.color }}>
                  <Icon size={16} />
                </span>
                {p.name}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {expertsFor(p.id).map((e) => (
                  <ExpertCard key={e.id} expert={e} color={p.color} />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
