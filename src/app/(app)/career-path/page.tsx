import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import AhpMatrix from "@/components/assessment/AhpMatrix";
import CareerPathFlow, { type FlowPathway } from "@/components/assessment/CareerPathFlow";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { fmtRank, fmtRF, fmtS } from "@/lib/study/format";
import { loadState } from "@/lib/study/service";
import { modelPathway, studyModel } from "@/data/study/model";
import { isPathwayId, pathwayById, pathways } from "@/data/study/pathways";

export const metadata: Metadata = { title: "Career pathways & AHP — GrowTern" };
export const dynamic = "force-dynamic";

export default async function CareerPathPage({ searchParams }: { searchParams: Promise<{ pathway?: string }> }) {
  const { pathway: requested } = await searchParams;
  const account = await getAccount();
  const state = account ? await loadState(await getDb(), account.accountId) : null;
  const result = state?.results?.result ?? null;
  const recommended = new Set(result?.recommended ?? []);

  const activeId = requested && isPathwayId(requested) ? requested : (result?.recommended[0] ?? pathways[0].id);
  const active = pathwayById[activeId];

  const flow: FlowPathway[] = pathways.map((p) => {
    const mp = modelPathway(p.id);
    const r = result?.pathways.find((x) => x.pathway === p.id);
    return {
      id: p.id,
      name: p.shortName,
      color: p.color,
      subtitle: r ? `Rank ${fmtRank(r.rank)} · S ${fmtS(r.S)} · RF ${fmtRF(r.RF)}` : `${p.competencies.length} competencies`,
      highlight: recommended.has(p.id),
      competencies: p.competencies.map((c, i) => ({ code: c.code, name: c.name, weight: mp.competencies[i].weight, required: mp.competencies[i].requiredLevel })),
    };
  });

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Career pathway recommendation"
        title="Your"
        accent="readiness ranking"
        description="GrowTern ranks four IT career pathways by how well your competency scores match the AHP weights built from entry-level job postings."
      />

      {result ? (
        <section className="space-y-3">
          <div className="glass-card divide-y divide-[var(--hairline)]">
            {result.pathways.map((r) => {
              const p = pathwayById[r.pathway];
              return (
                <div key={r.pathway} className="flex items-center gap-3 px-5 py-3 text-sm">
                  <span className="w-8 text-xs font-bold opacity-50 tabular-nums">{fmtRank(r.rank)}</span>
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={16} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className={`truncate ${recommended.has(r.pathway) ? "font-semibold" : ""}`}>
                      {p.shortName}
                      {r.tied && <span className="ml-2 text-[10px] font-semibold text-amber-700">tied</span>}
                    </p>
                    <p className="text-[11px] opacity-50">Requirement fit {fmtRF(r.RF)}</p>
                  </div>
                  <div className="w-28 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden hidden sm:block">
                    <div className="h-full rounded-full" style={{ width: `${(r.S / 5) * 100}%`, background: p.color }} />
                  </div>
                  <span className="font-bold tabular-nums w-14 text-right">{fmtS(r.S)}</span>
                </div>
              );
            })}
          </div>
          <Link href="/assessment/result" className="text-xs font-semibold accent-text inline-flex items-center gap-1">
            Full results with gaps and free resources <ArrowRight size={12} />
          </Link>
        </section>
      ) : (
        <section className="glass-card p-8 text-center">
          <Target size={32} className="mx-auto mb-3 opacity-50" />
          <h2 className="text-lg font-semibold mb-1">No readiness ranking yet</h2>
          <p className="text-sm opacity-60 mb-5">
            {account ? "Complete Parts I to III of Questionnaire A to see your ranking." : "Create a personal account and answer Questionnaire A to see your ranking."}
          </p>
          <Link href={account ? "/assessment/take" : "/sign-up?redirect_url=%2Fassessment%2Ftake"} className="btn-primary text-sm">
            {account ? "Go to Questionnaire A" : "Create personal account"} <ArrowRight size={16} />
          </Link>
        </section>
      )}

      <section id="ahp" className="section-scroll">
        <h2 className="text-lg font-bold mb-1">How the AHP weights are built</h2>
        <p className="text-sm opacity-60 mb-4 max-w-2xl">
          No person types in pairwise judgments. The weights come from how often entry-level job postings list each competency, and they are computed once, before
          data collection. Choose a pathway to see its stored model ({studyModel.kind === "provisional" ? "provisional pilot model" : studyModel.kind === "placeholder" ? "placeholder model from made-up postings" : `model ${studyModel.version}`}).
        </p>
        <div className="flex flex-wrap gap-2 mb-5" role="tablist" aria-label="Pathway">
          {pathways.map((p) => (
            <Link
              key={p.id}
              href={`/career-path?pathway=${p.id}#ahp`}
              role="tab"
              aria-selected={p.id === activeId}
              className={`chip ${p.id === activeId ? "chip--active" : ""}`}
              scroll={false}
            >
              <PathwayIcon icon={p.icon} size={14} /> {p.shortName}
            </Link>
          ))}
        </div>
        <div className="glass-card p-5 sm:p-6 space-y-7">
          <div>
            <h3 className="text-sm font-semibold mb-1">AHP hierarchy</h3>
            <p className="text-xs opacity-55 mb-3">The pathway and its competencies, with each competency&apos;s weight and required level R.</p>
            <CareerPathFlow pathways={flow.filter((f) => f.id === active.id)} />
          </div>
          <AhpMatrix pathway={active} model={modelPathway(active.id)} kind={studyModel.kind} />
        </div>
      </section>
    </div>
  );
}
