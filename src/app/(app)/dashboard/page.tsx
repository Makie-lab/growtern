import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ClipboardCheck, Mail } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import CareerPathCard from "@/components/assessment/CareerPathCard";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import TestSessions from "@/components/assessment/TestSessions";
import ProfileForm from "@/components/account/ProfileForm";
import { requireAccount } from "@/lib/account";
import { getSummary } from "@/lib/questionnaire";
import { q } from "@/lib/sql";
import { pathways } from "@/data/assessment/pathways";
import { expertById } from "@/data/experts";

export const metadata: Metadata = { title: "My account — GrowTern" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const account = await requireAccount("/dashboard");
  if (account.role === "researcher") redirect("/admin");
  const r = account.respondent;
  const [summary, requests] = await Promise.all([
    getSummary(r?.respondent_uuid),
    q<{ request_id: number; expert_ref: string; status: string }>(
      "SELECT TOP (20) request_id, expert_ref, status FROM careerpath.vw_my_consultation_requests WHERE account_id = @p0 ORDER BY created_at DESC",
      [account.userId],
    ),
  ]);
  const byCode = Object.fromEntries(summary.ranking.map((x) => [x.code, x]));

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Personal account" title={`Hi, ${account.name?.split(" ")[0] ?? "there"}`}
        description="Your questionnaire progress, readiness ranking and profile." />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6">
        <div className="space-y-6 min-w-0">
          {summary.ranking.length ? (
            <CareerPathCard ranking={summary.ranking} heading="The pathway you are most ready for now" />
          ) : (
            <div className="glass-card p-8 text-center">
              <ClipboardCheck size={32} className="mx-auto mb-3 opacity-50" />
              <h2 className="text-lg font-semibold mb-1">{r ? "Questionnaire in progress" : "Not started yet"}</h2>
              <p className="text-sm opacity-60 mb-5">Answer Parts I to IV of the questionnaire to see your readiness ranking for the four pathways.</p>
              <Link href={r ? "/assessment/take" : "/assessment"} className="btn-primary text-sm">
                {r ? "Continue the questionnaire" : "Start the assessment"} <ArrowRight size={16} />
              </Link>
            </div>
          )}

          <section className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {pathways.map((p) => {
              const row = byCode[p.code];
              return (
                <Link key={p.id} href={`/career-path?pathway=${p.id}#ahp`} className="glass-card p-4 glass-hover">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center mb-2" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={16} />
                  </span>
                  <p className="text-xs font-semibold">{p.name}</p>
                  {row ? (
                    <p className="text-[11px] opacity-60 tabular-nums">#{Number(row.readiness_rank)} · {row.match_score.toFixed(2)}/5 · {row.requirement_fit?.toFixed(0)}% fit</p>
                  ) : (
                    <p className="text-[11px] opacity-40">No result yet</p>
                  )}
                </Link>
              );
            })}
          </section>

          <TestSessions rows={summary.row ? [summary.row] : []} title="Questionnaire" />
          {summary.progress?.submitted && !summary.progress.part5_done && (
            <Link href={`/assessment/result/${summary.progress.assessment_id}#part5`} className="btn-primary text-sm">
              Answer Part V (usability) <ArrowRight size={16} />
            </Link>
          )}
        </div>

        <aside className="space-y-6">
          <ProfileForm
            email={account.email}
            status={r?.respondent_status ?? null}
            consentedAt={r?.consented_at ? new Date(r.consented_at).toISOString() : null}
            expertReview={Boolean(r?.consent_expert_review)}
            canWithdraw={Boolean(r)}
          />
          <section className="glass-card p-5">
            <h2 className="font-semibold mb-3 flex items-center gap-2"><Mail size={16} /> Expert requests</h2>
            {requests.length === 0 ? (
              <p className="text-xs opacity-50">No requests yet. <Link href="/experts" className="underline">Browse experts</Link></p>
            ) : (
              <ul className="space-y-2 text-xs">
                {requests.map((x) => (
                  <li key={x.request_id} className="flex justify-between gap-2">
                    <span className="truncate">{expertById.get(x.expert_ref)?.name ?? x.expert_ref}</span>
                    <span className="capitalize opacity-60">{x.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
