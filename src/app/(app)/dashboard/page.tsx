import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Mail } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import AccountSettings from "@/components/account/AccountSettings";
import DataRights from "@/components/account/DataRights";
import StudyProgress from "@/components/study/StudyProgress";
import { requireAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { listExpertRequests } from "@/lib/db/repo";
import { fmtRank, fmtRF, fmtS } from "@/lib/study/format";
import { loadState, progressOf } from "@/lib/study/service";
import { withdrawalOpen } from "@/lib/study/settings";
import { expertsUnlockedFor } from "@/lib/study/experts-access";
import { pathwayById } from "@/data/study/pathways";
import { expertById } from "@/data/experts";

export const metadata: Metadata = { title: "My account — GrowTern" };
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const account = await requireAccount("/dashboard");
  const db = await getDb();
  const state = await loadState(db, account.accountId);
  const result = state?.results?.result ?? null;
  const hideExperts = !(await expertsUnlockedFor(db, account.accountId));
  const requests = hideExperts ? [] : await listExpertRequests(db, account.accountId);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Personal account" title={`Hi, ${account.name.split(" ")[0]}`} description="Your progress in Questionnaire A, your results and your data." />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <div className="space-y-6 min-w-0">
          <StudyProgress progress={progressOf(state)} />

          {result && (
            <section className="glass-card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 className="font-semibold">Readiness ranking</h2>
                <Link href="/assessment/result" className="text-xs font-semibold accent-text inline-flex items-center gap-1">
                  Full results <ArrowRight size={12} />
                </Link>
              </div>
              <ol className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {result.pathways.map((r) => {
                  const p = pathwayById[r.pathway];
                  return (
                    <li key={r.pathway} className="rounded-xl border border-[var(--hairline)] p-3">
                      <span className="w-8 h-8 rounded-lg flex items-center justify-center mb-2" style={{ background: `${p.color}1f`, color: p.color }}>
                        <PathwayIcon icon={p.icon} size={16} />
                      </span>
                      <p className="text-xs font-semibold">
                        {fmtRank(r.rank)}. {p.shortName}
                      </p>
                      <p className="text-[11px] opacity-60 tabular-nums">
                        S {fmtS(r.S)} · fit {fmtRF(r.RF)}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {!hideExperts && (
            <section className="glass-card p-5">
              <h2 className="font-semibold mb-3 flex items-center gap-2">
                <Mail size={16} /> Expert requests
              </h2>
              {requests.length === 0 ? (
                <p className="text-xs opacity-50">
                  No requests yet.{" "}
                  <Link href="/experts" className="underline">
                    Browse experts
                  </Link>
                </p>
              ) : (
                <ul className="space-y-2 text-xs">
                  {requests.map((r) => (
                    <li key={r.requestId} className="flex justify-between gap-2">
                      <span className="truncate">{expertById.get(r.expertId)?.name ?? r.expertId}</span>
                      <span className="capitalize opacity-60">{r.status}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>

        <aside className="space-y-6">
          <AccountSettings name={account.name} email={account.email} createdAt={account.createdAt.toISOString()} />
          <DataRights hasResponse={Boolean(state)} expertReview={Boolean(state?.row.expertReviewConsent)} withdrawalOpen={withdrawalOpen()} />
        </aside>
      </div>
    </div>
  );
}
