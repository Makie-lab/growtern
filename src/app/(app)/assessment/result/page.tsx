import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import PartVGate from "@/components/study/PartVGate";
import ResultsView from "@/components/study/ResultsView";
import RecommendedExperts from "@/components/experts/RecommendedExperts";
import { requireAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loadState } from "@/lib/study/service";

export const metadata: Metadata = { title: "Your results — GrowTern" };
export const dynamic = "force-dynamic";

/** The signed-in owner's results. There is no ID in the URL, so no one can open another person's results. */
export default async function ResultPage() {
  const account = await requireAccount("/assessment/result");
  const state = await loadState(await getDb(), account.accountId);
  if (!state || state.row.status === "in_progress" || !state.results) redirect("/assessment/take");

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Questionnaire A · Results" title="Your" accent="results" />
      <ResultsView result={state.results.result} submittedAt={state.row.submittedAt} />
      <PartVGate viewed={Boolean(state.row.resultsViewedAt)} completed={state.row.status === "completed"} />
      <RecommendedExperts recommended={state.results.result.recommended} />
    </div>
  );
}
