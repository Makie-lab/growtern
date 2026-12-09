import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Lock } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import ExpertCard from "@/components/experts/ExpertCard";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { expertsUnlockedFor } from "@/lib/study/experts-access";
import { loadState } from "@/lib/study/service";
import { pathwayById } from "@/data/study/pathways";
import { expertPathways, expertsFor } from "@/data/experts";

export const metadata: Metadata = {
  title: "Experts in the Philippines — GrowTern",
  description: "Two Philippines-based practitioners for each pathway: Software Development, Technical Support, Systems Analysis and Data.",
};

export const dynamic = "force-dynamic";

export default async function ExpertsPage() {
  const account = await getAccount();
  const db = await getDb();
  const unlocked = await expertsUnlockedFor(db, account?.accountId);

  if (!unlocked) {
    return (
      <div>
        <PageHeader eyebrow="Expert guidance" title="Experts in the" accent="Philippines" />
        <section className="glass-card p-8 text-center max-w-xl mx-auto">
          <Lock size={28} className="mx-auto mb-3 opacity-50" />
          <h2 className="text-lg mb-2">Available after Questionnaire A</h2>
          <p className="text-[15px] opacity-75 mb-5">
            The experts open once you have submitted Questionnaire A and your results are ready, so that they do not shape your answers.
          </p>
          <Link href={account ? "/assessment/take" : "/sign-in?redirect_url=%2Fassessment%2Ftake"} className="btn-primary">
            {account ? "Continue Questionnaire A" : "Sign in"} <ArrowRight size={14} />
          </Link>
        </section>
      </div>
    );
  }

  // Put the respondent's recommended pathway(s) first.
  const state = account ? await loadState(db, account.accountId) : null;
  const recommended = state?.results?.result.recommended ?? [];
  const ordered = [...expertPathways].sort((a, b) => Number(recommended.includes(b.id)) - Number(recommended.includes(a.id)));

  return (
    <div>
      <PageHeader
        eyebrow="Expert guidance"
        title="Experts in the"
        accent="Philippines"
        description="Two practitioners per pathway, based across the Philippines. Send a consultation request from your personal account. A request never includes your answers or results."
      />
      <div className="space-y-12">
        {ordered.map((p) => (
          <section key={p.id} id={p.id} className="section-scroll">
            <h2 className="text-lg mb-4 flex items-center gap-2">
              <span className="w-8 h-8 flex items-center justify-center border" style={{ background: `${p.color}14`, color: p.color, borderColor: `${p.color}55` }}>
                <PathwayIcon icon={pathwayById[p.id].icon} size={16} />
              </span>
              {p.name}
              {recommended.includes(p.id) && <span className="ms-meta">[ your recommended pathway ]</span>}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {expertsFor(p.id).map((e) => (
                <ExpertCard key={e.id} expert={e} color={p.color} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
