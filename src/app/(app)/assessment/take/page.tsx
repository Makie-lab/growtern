import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PageHeader from "@/components/PageHeader";
import QuestionnaireRunner from "@/components/study/QuestionnaireRunner";
import StudyStart from "@/components/study/StudyStart";
import { requireAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loadState } from "@/lib/study/service";
import { studyPhase } from "@/lib/study/settings";
import { COMPETENCY_CODES } from "@/data/study/pathways";
import { COURSE_NUMBERS } from "@/data/study/courses";

export const metadata: Metadata = { title: "Questionnaire A — GrowTern" };
export const dynamic = "force-dynamic";

/**
 * The test: Part II (grades), then Part III (self-ratings). The consent and Part I are given
 * when the account is created; an account without them (for example after a withdrawal) gives
 * them here first. The draft is saved on the server under the account after every step.
 */
export default async function TakeQuestionnairePage() {
  const account = await requireAccount("/assessment/take");
  const state = await loadState(await getDb(), account.accountId);
  if (state && state.row.status !== "in_progress") redirect("/assessment/result");

  if (!state || !state.answers.profile) {
    return (
      <div>
        <PageHeader eyebrow="Questionnaire A" title="Before the" accent="test" description="Give your consent and fill in Part I. Then the test starts with Part II." />
        <StudyStart phase={state?.row.phase ?? studyPhase()} hasConsent={Boolean(state)} />
      </div>
    );
  }

  const a = state.answers;
  const answered = COURSE_NUMBERS.filter((n) => a.grades?.entries[n] !== undefined).length;
  const rated = COMPETENCY_CODES.filter((c) => a.selfRatings?.[c] !== undefined).length;
  // Open the first step that is not finished yet.
  const startAt = answered < COURSE_NUMBERS.length || !a.grades?.confirmed ? 0 : rated < COMPETENCY_CODES.length ? 1 : 2;

  return (
    <div>
      <PageHeader eyebrow="Questionnaire A" title="Career pathway" accent="questionnaire" />
      <QuestionnaireRunner phase={state.row.phase} initial={a} startAt={startAt} />
    </div>
  );
}
