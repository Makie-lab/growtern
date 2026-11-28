import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, Info } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CareerPathCard from "@/components/assessment/CareerPathCard";
import CareerPathFlow from "@/components/assessment/CareerPathFlow";
import PathwayBreakdown from "@/components/assessment/PathwayBreakdown";
import SusForm from "@/components/assessment/SusForm";
import ExpertCard from "@/components/experts/ExpertCard";
import { requireAccount } from "@/lib/account";
import { getAnswers, getCatalog, getProgress, getResult } from "@/lib/questionnaire";
import { call } from "@/lib/sql";
import { pathwayByCode } from "@/data/assessment/pathways";
import { expertsFor } from "@/data/experts";

export const metadata: Metadata = { title: "Your results — GrowTern" };
export const dynamic = "force-dynamic";

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await requireAccount(`/assessment/result/${id}`);
  const uuid = account.respondent?.respondent_uuid;
  if (!uuid || !/^\d+$/.test(id)) notFound();
  const result = await getResult(Number(id), uuid);
  if (!result) notFound();

  // Opening the results unlocks Part V (Appendix D: answer Part V only after viewing the results).
  await call("sp_mark_results_viewed", [uuid]);
  const [progress, catalog, answers] = await Promise.all([getProgress(uuid), getCatalog(), getAnswers(uuid)]);
  const top = result.ranking[0];
  const topPathway = pathwayByCode[top.code];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Your results"
        title="Readiness"
        accent="ranking"
        description="Based on your self-ratings and grades, weighted by what Philippine entry-level job postings ask for."
      >
        <div className="flex flex-wrap gap-2 mt-4">
          <Link href={`/reports/${result.assessment.assessment_id}`} className="btn-secondary text-sm" target="_blank">
            <FileText size={16} /> Printable report
          </Link>
          {!progress?.part5_done && <a href="#part5" className="btn-primary text-sm">Answer Part V</a>}
        </div>
      </PageHeader>

      <CareerPathCard ranking={result.ranking} scores={result.scores} gaps={result.gaps} />

      <section>
        <h2 className="text-lg font-bold mb-1">Readiness ranking</h2>
        <p className="text-sm opacity-60 mb-4">All four pathways, from the one you are most ready for.</p>
        <div className="glass-card divide-y divide-[var(--hairline)]">
          {result.ranking.map((r) => {
            const p = pathwayByCode[r.code];
            return (
              <div key={r.code} className="flex items-center gap-3 px-5 py-3 text-sm">
                <span className="w-8 font-bold tabular-nums opacity-60">#{Number(r.readiness_rank)}</span>
                <span className="flex-1 font-medium" style={{ color: p.color }}>{p.name}</span>
                <span className="hidden sm:block w-40 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden">
                  <span className="block h-full rounded-full" style={{ width: `${r.requirement_fit ?? 0}%`, background: p.color }} />
                </span>
                <span className="w-20 text-right tabular-nums text-xs opacity-70">{r.requirement_fit?.toFixed(1)}% fit</span>
                <span className="w-16 text-right font-bold tabular-nums">{r.match_score.toFixed(2)}</span>
              </div>
            );
          })}
        </div>
        <p className="text-xs opacity-55 mt-3 flex gap-1.5">
          <Info size={13} className="flex-shrink-0 mt-0.5" />
          <span>
            <b>Match score</b> (out of 5): your competency scores weighted by how often Philippine entry-level job postings ask for each competency (AHP
            weights). <b>Requirement fit</b>: the weighted share of the pathway&apos;s required entry-level levels you already meet; 100% means you meet
            the required level in every competency. A tied rank (for example 2.5) means two pathways have the same score. Competency score = (self-rating
            + grade score) / 2; a competency with no passed mapped course uses the self-rating alone.
          </span>
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-4">Competencies and what to improve first</h2>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {result.ranking.map((r) => <PathwayBreakdown key={r.code} row={r} scores={result.scores} gaps={result.gaps} />)}
        </div>
        <p className="text-xs opacity-55 mt-3">
          The learning resources are links to outside providers. They do not change any score or ranking, and the system does not record which ones you open.
        </p>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-1">How your ranking was built</h2>
        <p className="text-sm opacity-60 mb-4">Each pathway&apos;s competencies, weighted by AHP, with your score in each.</p>
        <CareerPathFlow ranking={result.ranking} scores={result.scores} />
      </section>

      <section>
        <h2 className="text-lg font-bold mb-1">Talk to a practitioner in {topPathway.name}</h2>
        <p className="text-sm opacity-60 mb-4">Optional. Sample profiles; this feature is not part of the study.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {expertsFor(topPathway.id).map((e) => <ExpertCard key={e.id} expert={e} color={topPathway.color} />)}
        </div>
      </section>

      {progress?.results_viewed && <SusForm items={catalog.sus} initial={answers.sus} done={Boolean(progress.part5_done)} />}
    </div>
  );
}
