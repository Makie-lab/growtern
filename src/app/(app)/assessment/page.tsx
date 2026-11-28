import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle, Clock, FileText, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import TestSessions from "@/components/assessment/TestSessions";
import { getAccount } from "@/lib/account";
import { getActiveModel, getSummary, type Progress } from "@/lib/questionnaire";
import { pathways, QUESTIONNAIRE } from "@/data/assessment/pathways";

export const metadata: Metadata = { title: "Career pathway assessment — GrowTern" };
export const dynamic = "force-dynamic";

const STEPS: { key: keyof Progress | "consent"; title: string; body: string }[] = [
  { key: "consent", title: "Consent and data privacy", body: "Read the statement and give your consent (RA 10173)." },
  { key: "part1_done", title: "Part I · Demographic profile", body: "Respondent status and graduation date." },
  { key: "part2_done", title: "Part II · Challenges and strategies", body: `${QUESTIONNAIRE.partII} statements; check the ones that apply.` },
  { key: "part3_done", title: "Part III · Competency self-assessment", body: `Rate yourself 1 to 5 on ${QUESTIONNAIRE.competencies} competencies.` },
  { key: "submitted", title: "Part IV · Academic grades", body: `Your final grades in ${QUESTIONNAIRE.courses} BSIT courses, then submit.` },
  { key: "results_viewed", title: "Your results", body: "Readiness ranking, match scores, gaps and free learning resources." },
  { key: "part5_done", title: "Part V · System usability", body: "Ten SUS items and one item about your results." },
];

export default async function AssessmentPage() {
  const account = await getAccount();
  const uuid = account?.respondent?.respondent_uuid;
  const [summary, model] = await Promise.all([getSummary(uuid), getActiveModel()]);
  const progress = summary.progress;
  const state = (k: (typeof STEPS)[number]["key"]) => (k === "consent" ? Boolean(uuid) : Boolean(progress?.[k]));
  const submitted = Boolean(progress?.submitted);
  const cta = !account
    ? { href: "/sign-up?redirect_url=/assessment/take", label: "Create an account to start" }
    : submitted
      ? { href: `/assessment/result/${progress!.assessment_id}`, label: progress?.part5_done ? "View my results" : "View results and answer Part V" }
      : { href: "/assessment/take", label: uuid ? "Continue the questionnaire" : "Start the questionnaire" };

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Career pathway assessment"
        title="Which IT pathway are you"
        accent="most ready for?"
        description="Rate yourself on the competencies Philippine entry-level job postings ask for, add your grades in the related BSIT courses, and see how ready you are for each of the four pathways."
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-6">
        <section className="glass-card p-5 sm:p-6">
          <h2 className="font-semibold mb-4">Questionnaire A, step by step</h2>
          <ol className="space-y-3">
            {STEPS.map((s, i) => {
              const ok = state(s.key);
              return (
                <li key={s.title} className="flex items-start gap-3">
                  {ok ? <CheckCircle2 size={20} className="text-emerald-600 flex-shrink-0" /> : <Circle size={20} className="opacity-30 flex-shrink-0" />}
                  <div>
                    <p className="text-sm font-semibold">{i + 1}. {s.title}</p>
                    <p className="text-xs opacity-60">{s.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          <Link href={cta.href} className="btn-primary text-sm mt-6">
            {cta.label} <ArrowRight size={16} />
          </Link>
        </section>

        <aside className="glass-card p-5 space-y-4 lg:sticky lg:top-10 self-start">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-1">Before you start</p>
            <ul className="text-xs space-y-2 opacity-75">
              <li className="flex gap-2"><Clock size={14} className="flex-shrink-0 mt-0.5" /> About {QUESTIONNAIRE.minutes} minutes. Your answers are saved after each part.</li>
              <li className="flex gap-2"><FileText size={14} className="flex-shrink-0 mt-0.5" /> Keep your official grade record open (PUP SIS or your printed copy of grades).</li>
              <li className="flex gap-2"><ShieldCheck size={14} className="flex-shrink-0 mt-0.5" /> For 4th-year BSIT students of PUPQC and BSIT graduates of the last 12 months. No student number is asked.</li>
            </ul>
          </div>
          {uuid && !submitted && (
            <p className="text-[11px] opacity-55 border-t border-[var(--hairline)] pt-3">
              Changed your mind? <Link href="/dashboard#withdraw" className="underline">Withdraw from the study</Link> before the analysis.
            </p>
          )}
        </aside>
      </div>

      <section>
        <h2 className="text-lg font-bold mb-1">The four pathways</h2>
        <p className="text-sm opacity-60 mb-4">
          Competency weights come from Philippine entry-level job postings through the Analytic Hierarchy Process (AHP): the competencies
          employers ask for most count most.{model.model?.uses_sample_data ? " The weights shown are from sample postings (demo data)." : ""}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pathways.map((p) => {
            const comps = model.weights.filter((w) => w.pathway_code === p.code);
            return (
              <article key={p.id} className="glass-card p-5">
                <div className="flex items-start gap-3 mb-4">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={20} />
                  </span>
                  <div>
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="text-xs opacity-55 leading-relaxed">{p.description}</p>
                  </div>
                </div>
                <ul className="space-y-1.5">
                  {comps.map((c) => (
                    <li key={c.code} className="flex items-center gap-3 text-xs">
                      <span className="flex-1 truncate">{c.name}</span>
                      <div className="w-24 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, c.ahp_weight * 250)}%`, background: p.color }} />
                      </div>
                      <span className="tabular-nums w-10 text-right opacity-70">{(c.ahp_weight * 100).toFixed(0)}%</span>
                    </li>
                  ))}
                  {comps.length === 0 && <li className="text-xs opacity-50">Weights appear after the researchers build the model.</li>}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      {summary.row && <TestSessions title="Your submission" rows={[summary.row]} />}
    </div>
  );
}
