import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import UsabilityForm from "@/components/study/UsabilityForm";
import { requireAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loadState } from "@/lib/study/service";

export const metadata: Metadata = { title: "Part IV. System Usability Scale — GrowTern" };
export const dynamic = "force-dynamic";

/** Part IV, only after Parts I to III were submitted and the results were viewed (Appendix D). */
export default async function UsabilityPage() {
  const account = await requireAccount("/assessment/usability");
  const state = await loadState(await getDb(), account.accountId);
  if (!state || state.row.status === "in_progress") redirect("/assessment/take");
  if (!state.row.resultsViewedAt) redirect("/assessment/result");

  return (
    <div>
      <PageHeader eyebrow="Questionnaire A · Part IV" title="System Usability Scale" accent="and one more item" />
      {state.row.status === "completed" ? (
        <section className="glass-card p-8 text-center">
          <CheckCircle2 size={36} className="mx-auto mb-3 text-emerald-600" />
          <h2 className="text-xl font-bold mb-1">You already answered Part IV</h2>
          <p className="text-sm opacity-65 mb-6">Thank you for completing Questionnaire A.</p>
          <Link href="/assessment/result" className="btn-primary text-sm px-5 py-2">
            View my results
          </Link>
        </section>
      ) : (
        <UsabilityForm />
      )}
    </div>
  );
}
