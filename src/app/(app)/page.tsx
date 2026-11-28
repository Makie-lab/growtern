import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  ClipboardCheck,
  MapPin,
  Scale,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/account";
import { getActiveModel, getSummary } from "@/lib/questionnaire";
import { pathwayByCode, pathwayById, pathways, QUESTIONNAIRE } from "@/data/assessment/pathways";
import { experts } from "@/data/experts";

const FEATURES = [
  {
    href: "/assessment",
    Icon: ClipboardCheck,
    title: "Competency assessment",
    body: `Rate yourself on ${QUESTIONNAIRE.competencies} competencies and add your grades in ${QUESTIONNAIRE.courses} BSIT courses.`,
  },
  {
    href: "/career-path#ahp",
    Icon: Scale,
    title: "AHP-weighted competency",
    body: "Weights come from Philippine entry-level job postings through AHP, so the skills employers ask for most count most.",
  },
  {
    href: "/career-path",
    Icon: Target,
    title: "Readiness ranking",
    body: "See which of the four pathways you are most ready for, your gaps, and free resources for each gap.",
  },
  {
    href: "/experts",
    Icon: Users,
    title: "Experts in the Philippines",
    body: "2 practitioners per pathway you can request a consultation from.",
  },
  {
    href: "/dashboard",
    Icon: UserRound,
    title: "Personal account",
    body: "Your progress, results and readiness ranking in one place.",
  },
];

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const account = await getAccount().catch(() => null);
  const [summary, model] = await Promise.all([
    getSummary(account?.respondent?.respondent_uuid).catch(() => ({ progress: null, row: null, ranking: [] })),
    getActiveModel().catch(() => ({ model: null, weights: [], stats: [], matrix: [] })),
  ]);
  const top = summary.ranking[0] ?? null;
  const firstName = account?.name?.split(" ")[0];
  const byCode = Object.fromEntries(summary.ranking.map((r) => [r.code, r]));

  return (
    <div className="space-y-12">
      {/* Hero */}
      <section className="glass-card p-6 sm:p-10 relative overflow-hidden">
        <div
          className="absolute -top-24 -right-24 w-80 h-80 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: "linear-gradient(135deg, #1e3a5f, #6366f1)" }}
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_300px] gap-8 items-center">
          <div>
            <p className="eyebrow mb-3">{account ? `Welcome back${firstName ? `, ${firstName}` : ""}` : "Career assessment for IT pathways"}</p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.05] mb-4">
              Find your{" "}
              <span className="font-serif italic accent-text" style={{ fontFamily: "'Instrument Serif', ui-serif, Georgia, serif" }}>
                IT career path
              </span>
            </h1>
            <p className="text-sm sm:text-base opacity-65 max-w-xl mb-6">
              For BSIT graduating students and fresh graduates of PUP Quezon City. Rate your competencies, add your grades, and
              see how ready you are for Software Development, Technical Support, Systems Analysis or Data, weighted by what
              Philippine entry-level job postings ask for.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/assessment" className="btn-primary">
                {summary.row ? "View my results" : summary.progress ? "Continue the questionnaire" : "Start the assessment"} <ArrowRight size={16} />
              </Link>
              {!account && (
                <Link href="/sign-up" className="btn-secondary">
                  Create personal account
                </Link>
              )}
            </div>
          </div>

          {/* Status card */}
          <div className="glass-card-subtle p-5">
            {top ? (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-1">Most ready for</p>
                <p className="text-xl font-bold" style={{ color: pathwayByCode[top.code].color }}>{pathwayByCode[top.code].name}</p>
                <p className="text-xs opacity-60 mb-4">Match {top.match_score.toFixed(2)}/5 · requirement fit {top.requirement_fit?.toFixed(0)}%</p>
                <Link href="/career-path" className="text-xs font-semibold accent-text inline-flex items-center gap-1">
                  See why <ArrowRight size={12} />
                </Link>
              </>
            ) : (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-3">How it works</p>
                <ol className="space-y-3 text-xs">
                  {["Give your consent", "Rate 22 competencies (1 to 5)", "Enter your grades in 17 courses", "See your readiness ranking & gaps"].map((step, i) => (
                    <li key={step} className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full accent-bg accent-text text-[11px] font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                      <span className="opacity-75">{step}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Features */}
      <section aria-labelledby="features-heading">
        <h2 id="features-heading" className="text-lg font-bold mb-4">What you can do</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {FEATURES.map(({ href, Icon, title, body }) => (
            <Link key={title} href={href} className="glass-card p-4 glass-hover group flex flex-col">
              <span className="w-9 h-9 rounded-lg accent-bg flex items-center justify-center mb-3">
                <Icon size={18} className="accent-icon" />
              </span>
              <h3 className="text-sm font-semibold mb-1">{title}</h3>
              <p className="text-xs opacity-60 leading-relaxed flex-1">{body}</p>
              <ArrowRight size={14} className="mt-3 opacity-30 group-hover:opacity-70 group-hover:translate-x-0.5 transition-all" />
            </Link>
          ))}
        </div>
      </section>

      {/* Pathway tests */}
      <section aria-labelledby="pathways-heading">
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="pathways-heading" className="text-lg font-bold">The four pathways</h2>
            <p className="text-xs opacity-55">5 to 6 competencies each · AHP weights from job postings</p>
          </div>
          <Link href="/assessment" className="text-xs font-semibold accent-text inline-flex items-center gap-1 flex-shrink-0">
            How it works <ArrowRight size={12} />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pathways.map((p) => {
            const latest = byCode[p.code];
            const comps = model.weights.filter((w) => w.pathway_code === p.code);
            return (
              <article key={p.id} className="glass-card p-5 flex flex-col">
                <div className="flex items-start gap-3 mb-3">
                  <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={20} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="text-xs opacity-55 leading-relaxed">{p.description}</p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1 mb-4">
                  {comps.map((c) => (
                    <span key={c.code} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tint)]">
                      {c.name} · {(c.ahp_weight * 100).toFixed(0)}%
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-[var(--hairline)]">
                  <p className="text-xs">
                    {latest ? (
                      <>
                        <span className="font-bold tabular-nums" style={{ color: p.color }}>#{Number(latest.readiness_rank)}</span>
                        <span className="opacity-55"> · match {latest.match_score.toFixed(2)}/5</span>
                      </>
                    ) : (
                      <span className="opacity-45">No result yet</span>
                    )}
                  </p>
                  <Link href={`/career-path?pathway=${p.id}#ahp`} className="btn-secondary text-xs px-4 py-2">
                    See weights
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Experts preview */}
      <section aria-labelledby="experts-heading">
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="experts-heading" className="text-lg font-bold">Experts in the Philippines</h2>
            <p className="text-xs opacity-55">2 per pathway · sample profiles · outside the study</p>
          </div>
          <Link href="/experts" className="text-xs font-semibold accent-text inline-flex items-center gap-1 flex-shrink-0">
            All experts <ArrowRight size={12} />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {experts.map((e) => {
            const p = pathwayById[e.pathway];
            return (
              <Link key={e.id} href={`/experts#${e.pathway}`} className="glass-card p-4 glass-hover">
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full text-[11px] font-bold flex items-center justify-center flex-shrink-0" style={{ background: `${p.color}1f`, color: p.color }}>
                    {e.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate flex items-center gap-1">
                      {e.name} {e.verified && <BadgeCheck size={13} className="text-emerald-600" />}
                    </p>
                    <p className="text-[11px] opacity-55 truncate">{e.title}</p>
                  </div>
                </div>
                <p className="text-[11px] opacity-55 mt-2 flex items-center gap-1 truncate">
                  <MapPin size={11} /> {e.location}
                </p>
                <p className="text-[10px] mt-1 font-semibold truncate" style={{ color: p.color }}>{p.name}</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Submission */}
      {summary.row && (
        <section aria-labelledby="recent-heading">
          <h2 id="recent-heading" className="text-lg font-bold mb-4">Your submission</h2>
          <div className="glass-card divide-y divide-[var(--hairline)]">
            <Link href={`/assessment/result/${summary.row.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-[var(--tint)]">
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{pathwayByCode[summary.row.topCode].name}</p>
                <p className="text-[11px] opacity-50 truncate">{summary.row.detail}</p>
              </div>
              <span className="font-bold tabular-nums">{summary.row.matchScore.toFixed(2)}</span>
              <ArrowRight size={14} className="opacity-40" />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}
