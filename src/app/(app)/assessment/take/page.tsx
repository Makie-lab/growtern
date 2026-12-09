import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import QuestionnaireRunner from "@/components/study/QuestionnaireRunner";
import { requireAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loadState } from "@/lib/study/service";
import { studyPhase } from "@/lib/study/settings";
import { COMPETENCY_CODES } from "@/data/study/pathways";
import { COURSE_NUMBERS } from "@/data/study/courses";

export const metadata: Metadata = { title: "Questionnaire A — GrowTern" };
export const dynamic = "force-dynamic";

/** Questionnaire A, Parts I to IV. The draft is saved on the server under the account after every step. */
export default async function TakeQuestionnairePage() {
  const account = await requireAccount("/assessment/take");
  const state = await loadState(await getDb(), account.accountId);
  if (state && state.row.status !== "in_progress") redirect("/assessment/result");

  const a = state?.answers ?? {};
  const rated = COMPETENCY_CODES.filter((c) => a.part3?.[c] !== undefined).length;
  const answered = COURSE_NUMBERS.filter((n) => a.part4?.entries[n] !== undefined).length;
  // Open the first step that is not finished yet.
  const startAt = !a.consent
    ? 0
    : !a.part1
      ? 1
      : !state?.row.part2SavedAt
        ? 2
        : rated < COMPETENCY_CODES.length
          ? 3
          : answered < COURSE_NUMBERS.length || !a.part4?.confirmed
            ? 4
            : 5;

  return (
    <div>
      <PageHeader eyebrow="Questionnaire A" title="Career pathway" accent="questionnaire" />
      <QuestionnaireRunner phase={state?.row.phase ?? studyPhase()} initial={a} startAt={startAt} />
    </div>
  );
}
