import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BookOpen, ExternalLink, FileText, RefreshCw, RotateCcw } from "lucide-react";
import AnswerReview, { type ReviewItem } from "@/components/assessment/AnswerReview";
import CareerPathCard from "@/components/assessment/CareerPathCard";
import CareerPathFlow from "@/components/assessment/CareerPathFlow";
import PathwayBreakdown from "@/components/assessment/PathwayBreakdown";
import ExpertCard from "@/components/experts/ExpertCard";
import { requireAccount } from "@/lib/account";
import { getDb } from "@/server/db";
import { getOwnSubmittedAttempt } from "@/server/assessments";
import { listExperts, resourcesForCompetencies } from "@/server/guidance";
import { pathwayById } from "@/data/assessment/pathways";

function formatDuration(seconds: number | null) {
  if (seconds === null) return "—";
  const m = Math.floor(seconds / 60);
  return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m ${seconds % 60}s`;
}

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const account = await requireAccount(`/assessment/result/${id}`);
  const db = await getDb();
  // Owner only; another learner's attempt is a 404 (ADD §4.6 Identity and ownership).
  const attempt = await getOwnSubmittedAttempt(db, account, id);
  if (!attempt) notFound();

  const { result } = attempt;
  const primaryPathway = pathwayById[result.careerPath.primary.pathway];
  const questions = attempt.questions;
  // Competency gaps → reviewed, tagged learning resources (ADD §4.3 "Gap to learning").
  const gapCompetencies = result.pathways
    .flatMap((p) => p.competencies.map((c) => ({ ...c, pathwayName: p.name })))
    .filter((c) => c.score < 70)
    .sort((a, b) => a.score - b.score)
    .slice(0, 4);
  const [resources, experts] = await Promise.all([
    resourcesForCompetencies(db, gapCompetencies.map((c) => c.id), 2),
    listExperts(db, { verifiedOnly: true, pathway: primaryPathway.id }),
  ]);
  const total = questions.length;
  const correct = result.pathways.reduce((n, p) => n + p.correct, 0);
  const skipped = questions.filter((q) => attempt.answers[q.id] === undefined).length;
  const incorrect = total - correct - skipped;
  const percent = Math.round((correct / total) * 100);
  const competencyNames = new Map(
    attempt.pathways.flatMap((p) => pathwayById[p].competencies.map((c) => [c.id, c.name] as const))
  );

  const review: ReviewItem[] = questions.map((q, i) => ({
    id: q.id,
    number: i + 1,
    prompt: q.prompt,
    competency: competencyNames.get(q.competency) ?? "",
    options: q.options,
    answer: q.answer,
    picked: attempt.answers[q.id] ?? null,
  }));

  const retakeHref = `/assessment/take?pathways=${attempt.pathways.join(",")}`;
  const ring = `conic-gradient(var(--accent) ${percent * 3.6}deg, var(--tint) 0deg)`;

  return (
    <div className="space-y-8">
      <Link href="/assessment" className="inline-flex items-center gap-2 text-sm opacity-50 hover:opacity-100 transition-opacity">
        <ArrowLeft size={16} /> Assessment
      </Link>

      {/* Test results summary */}
      <section className="glass-card p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
          <div className="w-28 h-28 rounded-full p-2 flex-shrink-0" style={{ background: ring }} aria-label={`${percent}% correct`}>
            <div className="w-full h-full rounded-full bg-[var(--background)] flex flex-col items-center justify-center">
              <span className="text-2xl font-bold tabular-nums">{percent}%</span>
              <span className="text-[10px] opacity-50">correct</span>
            </div>
          </div>
          <div className="flex-1">
            <p className="eyebrow mb-1">Test results</p>
            <h1 className="text-2xl font-bold tracking-tight mb-1">
              {attempt.pathways.length === 4 ? "Full assessment" : attempt.pathways.map((p) => pathwayById[p].name).join(" + ")}
            </h1>
            <p className="text-xs opacity-55">
              {new Date(attempt.submittedAt).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })}
              {" · "}
              {attempt.versions.map((v) => `${pathwayById[v.pathwayId].shortName} questions v${v.assessmentVersion} / model v${v.scoringModelVersion}`).join(", ")}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mt-4">
              {[
                ["AHP score", String(result.overallScore), ""],
                ["Correct", String(correct), "text-emerald-600"],
                ["Incorrect", String(incorrect), "text-red-500"],
                ["Skipped", String(skipped), ""],
                ["Time", formatDuration(attempt.durationSeconds), ""],
              ].map(([label, value, cls]) => (
                <div key={label} className="border border-dashed border-[var(--hairline-strong)] px-3 py-2">
                  <p className={`text-lg font-bold tabular-nums ${cls}`}>{value}</p>
                  <p className="text-[10px] opacity-55">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-6 pt-5 border-t border-[var(--hairline)]">
          <Link href={retakeHref} className="btn-primary text-sm px-4 py-2">
            <RotateCcw size={15} /> Retake this test
          </Link>
          <Link href={`${retakeHref}&shuffle=1`} className="btn-secondary text-sm px-4 py-2">
            <RefreshCw size={15} /> Retake shuffled
          </Link>
          <Link href="/assessment" className="btn-secondary text-sm px-4 py-2">New test</Link>
          <a href={`/reports/${attempt.id}`} target="_blank" rel="noopener noreferrer" className="btn-secondary text-sm px-4 py-2">
            <FileText size={15} /> Printable report
          </a>
        </div>
      </section>

      <CareerPathCard result={result} />

      <section>
        <h2 className="text-lg font-bold mb-4">AHP-weighted competency breakdown</h2>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {result.pathways.map((p) => (
            <PathwayBreakdown key={p.pathway} result={p} />
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-1">AHP hierarchy</h2>
        <p className="text-sm opacity-60 mb-4">
          Pathway → weighted competencies → careers. Thicker edges carry more AHP weight; the animated path leads to your
          identified career.
        </p>
        <CareerPathFlow results={result.pathways} primaryCareerId={result.careerPath.primary.id} />
      </section>

      <section>
        <h2 className="text-lg font-bold mb-1 flex items-center gap-2"><BookOpen size={18} /> Close your gaps</h2>
        <p className="text-sm opacity-60 mb-4">
          Reviewed learning resources tagged to your lowest competencies. Links open external sites; no assessment data is sent.
        </p>
        {gapCompetencies.length === 0 ? (
          <p className="glass-card p-5 text-sm opacity-70">Every competency is at Proficient or above. Retake later to track your progress.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {gapCompetencies.map((c) => {
              const list = resources.filter((r) => r.competencyId === c.id);
              return (
                <div key={c.id} className="glass-card p-5">
                  <p className="text-sm font-semibold">{c.name}</p>
                  <p className="text-[11px] opacity-55 mb-3">{c.pathwayName} · score {c.score}/100</p>
                  {list.length === 0 ? (
                    <p className="text-xs opacity-50">No reviewed resource is tagged to this competency yet.</p>
                  ) : (
                    <ul className="space-y-2">
                      {list.map((r) => (
                        <li key={r.id}>
                          <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-xs inline-flex items-center gap-1.5 hover:underline">
                            <ExternalLink size={12} /> {r.title}
                          </a>
                          <span className="text-[10px] opacity-50 ml-1">
                            {r.provider} · {r.category}{r.isFree ? " · Free" : ""}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-lg font-bold mb-1">Talk to an expert in {primaryPathway.name}</h2>
        <p className="text-sm opacity-60 mb-4">
          Verified Philippines-based practitioners. You choose whether they can see this result, and you can revoke access at any time.
        </p>
        {experts.length === 0 ? (
          <p className="glass-card p-5 text-sm opacity-70">No verified expert is available for this pathway yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {experts.map((e) => (
              <ExpertCard key={e.id} expert={e} attemptId={attempt.id} color={primaryPathway.color} />
            ))}
          </div>
        )}
      </section>

      <AnswerReview items={review} />
    </div>
  );
}
