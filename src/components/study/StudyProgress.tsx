import Link from "next/link";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { PART_SHORT, PART_TITLES } from "@/data/study/survey";
import type { progressOf } from "@/lib/study/service";

type Progress = ReturnType<typeof progressOf>;

/** Progress through the consent and Parts I to III, the results and Part IV (one response per account). */
export default function StudyProgress({ progress, compact = false }: { progress: Progress; compact?: boolean }) {
  const steps: { label: string; done: boolean; detail?: string }[] = [
    { label: `Consent and ${PART_SHORT.profile} (with your account)`, done: progress.consent && progress.profile },
    {
      label: PART_TITLES.grades,
      done: progress.submitted || (progress.grades === 17 && progress.gradesConfirmed),
      detail: progress.submitted ? undefined : `${progress.grades} of 17 answered`,
    },
    {
      label: PART_TITLES.selfAssessment,
      done: progress.submitted || progress.selfRatings === 22,
      detail: progress.submitted ? undefined : `${progress.selfRatings} of 22 rated`,
    },
    { label: "Results and recommended roles", done: progress.submitted },
    { label: "Results viewed", done: progress.resultsViewed },
    { label: `${PART_SHORT.usability}. System Usability Scale`, done: progress.completed },
  ];
  const doneCount = steps.filter((s) => s.done).length;

  let cta: { href: string; label: string } | null;
  if (!progress.started) cta = { href: "/assessment/take", label: "Start Questionnaire A" };
  else if (!progress.submitted) cta = { href: "/assessment/take", label: progress.grades || progress.selfRatings ? "Continue where you left off" : "Start the test" };
  else if (!progress.resultsViewed) cta = { href: "/assessment/result", label: "View your results" };
  else if (!progress.completed) cta = { href: "/assessment/usability", label: `Answer ${PART_SHORT.usability}` };
  else cta = { href: "/assessment/result", label: "View your results" };

  return (
    <section className="glass-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="font-semibold">Questionnaire A</h2>
        <span className="text-xs opacity-55 tabular-nums">
          {doneCount} of {steps.length} steps
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[var(--tint)] overflow-hidden mb-4" aria-hidden>
        <div className="h-full rounded-full bg-[var(--accent)]" style={{ width: `${(doneCount / steps.length) * 100}%` }} />
      </div>
      {!compact && (
        <ol className="space-y-2 mb-5">
          {steps.map((s) => (
            <li key={s.label} className="flex items-center gap-2 text-sm">
              {s.done ? <CheckCircle2 size={16} className="text-emerald-600 flex-shrink-0" /> : <Circle size={16} className="opacity-30 flex-shrink-0" />}
              <span className={s.done ? "" : "opacity-70"}>{s.label}</span>
              {s.detail && <span className="text-[11px] opacity-50 ml-auto tabular-nums">{s.detail}</span>}
            </li>
          ))}
        </ol>
      )}
      {progress.submitted && !progress.completed && progress.resultsViewed && (
        <p className="text-xs opacity-60 mb-3">Parts I to III are submitted and can no longer be changed.</p>
      )}
      {cta && (
        <Link href={cta.href} className="btn-primary text-sm px-5 py-2">
          {cta.label} <ArrowRight size={15} />
        </Link>
      )}
    </section>
  );
}
