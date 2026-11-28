import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import AhpMatrix from "@/components/assessment/AhpMatrix";
import CareerPathCard from "@/components/assessment/CareerPathCard";
import CareerPathFlow from "@/components/assessment/CareerPathFlow";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/account";
import { getActiveModel, getResult, getSummary } from "@/lib/questionnaire";
import { isPathwayId, pathwayById, pathways } from "@/data/assessment/pathways";

export const metadata: Metadata = { title: "Career path & AHP — GrowTern" };
export const dynamic = "force-dynamic";

export default async function CareerPathPage({ searchParams }: { searchParams: Promise<{ pathway?: string }> }) {
  const { pathway: requested } = await searchParams;
  const account = await getAccount();
  const uuid = account?.respondent?.respondent_uuid;
  const [summary, model] = await Promise.all([getSummary(uuid), getActiveModel()]);
  const result = summary.row && uuid ? await getResult(summary.row.id, uuid) : null;

  const topId = result ? pathways.find((p) => p.code === result.ranking[0]?.code)?.id : undefined;
  const activeId = requested && isPathwayId(requested) ? requested : topId ?? pathways[0].id;
  const active = pathwayById[activeId];

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Career pathway identification"
        title="Your"
        accent="career path"
        description="GrowTern ranks the four IT pathways with AHP-weighted competency scores: your self-ratings and grades, weighted by what Philippine entry-level job postings ask for."
      />

      {result ? (
        <section className="space-y-5">
          <CareerPathCard ranking={result.ranking} scores={result.scores} gaps={result.gaps} heading="Identified from your submitted questionnaire" />
          <div>
            <h2 className="text-lg font-bold mb-1">Pathway ranking</h2>
            <p className="text-xs opacity-55 mb-3">The four pathways by AHP match score, with your requirement fit.</p>
            <div className="glass-card divide-y divide-[var(--hairline)]">
              {result.ranking.map((r, i) => {
                const p = pathways.find((x) => x.code === r.code)!;
                return (
                  <Link key={r.code} href={`/career-path?pathway=${p.id}#ahp`} scroll={false} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-[var(--tint)]">
                    <span className="w-6 text-xs font-bold opacity-40 tabular-nums">{Number(r.readiness_rank)}</span>
                    <div className="flex-1 min-w-0">
                      <p className={`truncate ${i === 0 ? "font-semibold" : ""}`}>{p.name}</p>
                      <p className="text-[11px] opacity-50">Requirement fit {r.requirement_fit?.toFixed(1)}%</p>
                    </div>
                    <div className="w-28 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden hidden sm:block">
                      <div className="h-full rounded-full" style={{ width: `${(r.match_score / 5) * 100}%`, background: p.color }} />
                    </div>
                    <span className="font-bold tabular-nums w-12 text-right">{r.match_score.toFixed(2)}</span>
                  </Link>
                );
              })}
            </div>
          </div>
          <div>
            <h2 className="text-lg font-bold mb-3">AHP hierarchy</h2>
            <CareerPathFlow ranking={result.ranking} scores={result.scores} />
          </div>
          <Link href={`/assessment/result/${result.assessment.assessment_id}`} className="btn-secondary text-sm">
            Full results, gaps and learning resources <ArrowRight size={16} />
          </Link>
        </section>
      ) : (
        <section className="glass-card p-8 text-center">
          <Target size={32} className="mx-auto mb-3 opacity-50" />
          <h2 className="text-lg font-semibold mb-1">No career path yet</h2>
          <p className="text-sm opacity-60 mb-5">
            {account ? "Answer the questionnaire (Parts I to IV) to see your readiness ranking." : "Create a personal account and answer the questionnaire to see your readiness ranking."}
          </p>
          <Link href={account ? "/assessment" : "/sign-up?redirect_url=%2Fassessment"} className="btn-primary text-sm">
            {account ? "Start the assessment" : "Create personal account"} <ArrowRight size={16} />
          </Link>
        </section>
      )}

      <section id="ahp" className="section-scroll">
        <h2 className="text-lg font-bold mb-1">How the AHP weighting works</h2>
        <p className="text-sm opacity-60 mb-4 max-w-2xl">
          The weights come from coded Philippine entry-level job postings, not from opinions. Choose a pathway to see how often postings ask for
          each competency, the pairwise matrix built from those frequencies, the weights, and the consistency check.
          {model.model?.uses_sample_data ? " These numbers come from sample postings (demo data)." : ""}
        </p>
        <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Pathway">
          {pathways.map((p) => (
            <Link key={p.id} href={`/career-path?pathway=${p.id}#ahp`} role="tab" aria-selected={p.id === activeId}
              className={`chip ${p.id === activeId ? "chip--active" : ""}`} scroll={false}>
              <PathwayIcon icon={p.icon} size={14} /> {p.name}
            </Link>
          ))}
        </div>
        <div className="glass-card p-5 sm:p-6">
          <AhpMatrix
            color={active.color}
            weights={model.weights.filter((w) => w.pathway_code === active.code)}
            cells={model.matrix.filter((c) => c.pathway_code === active.code)}
            stats={model.stats.find((s) => s.pathway_code === active.code)}
          />
        </div>
        {model.weights.length > 0 && (
          <div className="mt-6">
            <h3 className="text-sm font-semibold mb-3">All four pathways</h3>
            <CareerPathFlow
              pathways={pathways.map((p) => ({
                code: p.code,
                subtitle: `CR ${model.stats.find((s) => s.pathway_code === p.code)?.cr.toFixed(3) ?? "—"}`,
                highlight: p.id === activeId,
                competencies: model.weights.filter((w) => w.pathway_code === p.code).map((w) => ({
                  code: w.code, name: w.name, weight: w.ahp_weight, subtitle: `w ${(w.ahp_weight * 100).toFixed(0)}% · R ${w.required_level}`,
                })),
              }))}
            />
          </div>
        )}
      </section>
    </div>
  );
}
