import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ClipboardList, FlaskConical, Lock, ShieldCheck } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import StudyProgress from "@/components/study/StudyProgress";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { loadState, progressOf } from "@/lib/study/service";
import { studyPhase } from "@/lib/study/settings";
import { ORDER_OF_COMPLETION, PILOT_NOTICE } from "@/data/study/consent";
import { PART_TITLES } from "@/data/study/survey";

export const metadata: Metadata = {
  title: "Questionnaire A — GrowTern",
  description: "Competency self-ratings and BSIT course grades, ranked against four IT career pathways with AHP weights from entry-level job postings.",
};
export const dynamic = "force-dynamic";

const PARTS: { title: string; body: string }[] = [
  {
    title: `Create your account: consent and ${PART_TITLES.profile}`,
    body: "Read the informed consent and data privacy statement (two boxes are required; the expert-review box is optional), then give your respondent status, graduation month and year, and (BSIT Fresh Graduates, optional) the pathway of your current job.",
  },
  { title: PART_TITLES.grades, body: "Enter your final grades in 17 BSIT courses, copied from your official grade record." },
  { title: PART_TITLES.selfAssessment, body: "Rate yourself on 22 competencies of four pathways, from level 1 to level 5." },
  {
    title: "Your results",
    body: "Your recommended career pathway and entry-level job roles, the readiness ranking of the four pathways, match scores, requirement fit scores, your largest gaps and free resources for them.",
  },
  { title: PART_TITLES.usability, body: "Ten SUS statements and one additional item, answered after you have viewed your results." },
];

export default async function AssessmentPage() {
  const account = await getAccount();
  const state = account ? await loadState(await getDb(), account.accountId) : null;
  const phase = state?.row.phase ?? studyPhase();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Questionnaire A"
        title="Career pathway"
        accent="questionnaire"
        description="For BSIT Graduating Students and BSIT Fresh Graduates of PUP Quezon City. It takes about 30 to 40 minutes, including the time to view your results."
      />

      {phase === "pilot" && (
        <p className="glass-card-subtle p-4 text-xs flex gap-2 leading-relaxed border border-amber-500/30">
          <FlaskConical size={16} className="text-amber-600 flex-shrink-0" />
          {PILOT_NOTICE}
        </p>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        <section className="glass-card p-5 sm:p-6">
          <h2 className="font-semibold mb-1 flex items-center gap-2">
            <ClipboardList size={16} /> What you will answer
          </h2>
          <p className="text-xs opacity-60 mb-4">{ORDER_OF_COMPLETION}</p>
          <ol className="space-y-3">
            {PARTS.map((p, i) => (
              <li key={p.title} className="flex gap-3">
                <span className="w-6 h-6 rounded-full accent-bg accent-text text-[11px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                <div>
                  <p className="text-sm font-medium">{p.title}</p>
                  <p className="text-xs opacity-60 leading-relaxed">{p.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <aside className="space-y-4">
          {account ? (
            <StudyProgress progress={progressOf(state)} />
          ) : (
            <section className="glass-card p-5 sm:p-6">
              <h2 className="font-semibold mb-1">Create your account first</h2>
              <p className="text-xs opacity-60 mb-4">
                Creating the account includes the consent and Part I. Your answers are then saved to your own account as you go, so you can stop and continue later on
                any device.
              </p>
              <div className="flex flex-col gap-2">
                <Link href="/sign-up?redirect_url=%2Fassessment%2Ftake" className="btn-primary justify-center text-sm py-2.5">
                  Create personal account <ArrowRight size={15} />
                </Link>
                <Link href="/sign-in?redirect_url=%2Fassessment%2Ftake" className="btn-secondary justify-center text-sm py-2.5">
                  Sign in
                </Link>
              </div>
            </section>
          )}
          <section className="glass-card-subtle p-4 text-xs leading-relaxed space-y-2">
            <p className="flex gap-2">
              <ShieldCheck size={14} className="flex-shrink-0 mt-0.5" /> Your answers are encrypted and stored under a random identifier, apart from your account details. Only the
              researchers can access individual responses.
            </p>
            <p className="flex gap-2">
              <Lock size={14} className="flex-shrink-0 mt-0.5" /> One response per account. You can edit Parts I to III until you submit them.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
