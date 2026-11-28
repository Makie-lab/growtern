import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import QuestionnaireRunner from "@/components/assessment/QuestionnaireRunner";
import { requireAccount } from "@/lib/account";
import { getAnswers, getCatalog, getProgress } from "@/lib/questionnaire";

export const metadata: Metadata = { title: "Questionnaire — GrowTern" };
export const dynamic = "force-dynamic";

export default async function TakePage() {
  const account = await requireAccount("/assessment/take");
  if (account.role === "researcher") redirect("/admin");
  const uuid = account.respondent?.respondent_uuid;
  const [catalog, progress, answers] = await Promise.all([
    getCatalog(),
    uuid ? getProgress(uuid) : null,
    uuid ? getAnswers(uuid) : null,
  ]);
  if (progress?.submitted && progress.assessment_id) redirect(`/assessment/result/${progress.assessment_id}`);

  return (
    <div>
      <PageHeader
        eyebrow="Questionnaire A"
        title="Career pathway"
        accent="questionnaire"
        description="Answer each part in order. Your answers are saved when you continue, so you can stop and come back later."
      />
      <QuestionnaireRunner catalog={catalog} consented={Boolean(uuid)} progress={progress} answers={answers} />
    </div>
  );
}
