import Link from "next/link";
import { ArrowRight, BadgeCheck, BookOpen, ClipboardCheck, MapPin, Scale, Target, UserRound, Users } from "lucide-react";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { fmtRank, fmtRF, fmtS } from "@/lib/study/format";
import { loadState, progressOf } from "@/lib/study/service";
import { studyMode } from "@/lib/study/settings";
import { pathwayById, pathways } from "@/data/study/pathways";
import { ROLES } from "@/data/study/roles";
import { expertPathways, experts } from "@/data/experts";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    href: "/assessment",
    Icon: ClipboardCheck,
    title: "Questionnaire A",
    body: "Enter your grades in 17 BSIT courses and rate yourself on 22 competencies. About 30 to 40 minutes.",
  },
  {
    href: "/career-path#ahp",
    Icon: Scale,
    title: "AHP weights from job postings",
    body: "Each competency's weight comes from how often entry-level job postings ask for it.",
  },
  {
    href: "/career-path",
    Icon: Target,
    title: "Recommended pathway and roles",
    body: "The four pathways ranked by your match score, and entry-level job roles in your best-matching pathway.",
  },
  {
    href: "/assessment",
    Icon: BookOpen,
    title: "Free resources for your gaps",
    body: "Two to three free learning resources for each of your largest competency gaps.",
  },
  {
    href: "/dashboard",
    Icon: UserRound,
    title: "Personal account",
    body: "Your progress, your results and your data rights, visible only to you.",
  },
];

const EXPERTS_FEATURE = {
  href: "/experts",
  Icon: Users,
  title: "Experts in the Philippines",
  body: "2 practitioners per pathway you can request a consultation from.",
};

export default async function HomePage() {
  const account = await getAccount();
  const state = account ? await loadState(await getDb(), account.accountId) : null;
  const progress = progressOf(state);
  const result = state?.results?.result ?? null;
  const firstName = account?.name.split(" ")[0];
  const showExperts = !studyMode();
  const features = showExperts ? [...FEATURES, EXPERTS_FEATURE] : FEATURES;

  const primaryCta = !account
    ? { href: "/assessment", label: "Start Questionnaire A" }
    : result
      ? { href: "/assessment/result", label: "View your results" }
      : progress.started
        ? { href: "/assessment/take", label: "Continue Questionnaire A" }
        : { href: "/assessment/take", label: "Start Questionnaire A" };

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
            <p className="eyebrow mb-3">{account ? `Welcome back${firstName ? `, ${firstName}` : ""}` : "Career pathway recommendation for BSIT students"}</p>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.05] mb-4">
              Find your{" "}
              <span className="font-serif italic accent-text" style={{ fontFamily: "'Instrument Serif', ui-serif, Georgia, serif" }}>
                IT career pathway
              </span>
            </h1>
            <p className="text-sm sm:text-base opacity-65 max-w-xl mb-6">
              For BSIT Graduating Students and BSIT Fresh Graduates of PUP Quezon City. Rate your competencies and enter your grades; GrowTern ranks Software
              Development, Technical Support, Systems Analysis and Data with AHP weights from entry-level job postings, and links free resources to your largest
              gaps.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href={primaryCta.href} className="btn-primary">
                {primaryCta.label} <ArrowRight size={16} />
              </Link>
              {!account && (
                <Link href="/sign-up?redirect_url=%2Fassessment%2Ftake" className="btn-secondary">
                  Create personal account
                </Link>
              )}
            </div>
          </div>

          {/* Status card */}
          <div className="glass-card-subtle p-5">
            {result ? (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-1">Recommended career pathway</p>
                {result.recommended.map((id) => (
                  <div key={id} className="mb-1">
                    <p className="text-xl font-bold" style={{ color: pathwayById[id].color }}>
                      {pathwayById[id].shortName}
                    </p>
                    <p className="text-xs opacity-70">
                      {ROLES[id]
                        .slice(0, 3)
                        .map((r) => r.title)
                        .join(", ")}
                      , and more
                    </p>
                  </div>
                ))}
                <p className="text-xs opacity-60 mb-4">
                  {result.recommended.length > 1 ? "Tied for the top rank" : `Match score ${fmtS(result.pathways[0].S)} · fit ${fmtRF(result.pathways[0].RF)}`}
                </p>
                <Link href="/assessment/result" className="text-xs font-semibold accent-text inline-flex items-center gap-1">
                  See your results <ArrowRight size={12} />
                </Link>
              </>
            ) : (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-3">How it works</p>
                <ol className="space-y-3 text-xs">
                  {["Create your account: consent and Part I", "Enter your grades (Part II), then rate yourself (Part III)", "See your recommended pathway, roles and gaps", "Answer Part IV (usability)"].map((step, i) => (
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
        <h2 id="features-heading" className="text-lg font-bold mb-4">
          What you can do
        </h2>
        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${features.length > 5 ? "lg:grid-cols-3" : "lg:grid-cols-5"}`}>
          {features.map(({ href, Icon, title, body }) => (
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

      {/* The four pathways */}
      <section aria-labelledby="pathways-heading">
        <div className="flex items-end justify-between gap-3 mb-4">
          <div>
            <h2 id="pathways-heading" className="text-lg font-bold">
              The four pathways
            </h2>
            <p className="text-xs opacity-55">22 competencies in all · rated from level 1 to level 5</p>
          </div>
          <Link href="/career-path" className="text-xs font-semibold accent-text inline-flex items-center gap-1 flex-shrink-0">
            Readiness ranking <ArrowRight size={12} />
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {pathways.map((p) => {
            const r = result?.pathways.find((x) => x.pathway === p.id);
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
                  {p.competencies.map((c) => (
                    <span key={c.code} className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--tint)]">
                      {c.name}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-3 pt-3 border-t border-[var(--hairline)]">
                  <p className="text-xs">
                    {r ? (
                      <>
                        <span className="font-bold tabular-nums" style={{ color: p.color }}>
                          Rank {fmtRank(r.rank)}
                        </span>
                        <span className="opacity-55">
                          {" "}
                          · S {fmtS(r.S)} · fit {fmtRF(r.RF)}
                        </span>
                      </>
                    ) : (
                      <span className="opacity-45">{p.competencies.length} competencies</span>
                    )}
                  </p>
                  <Link href={r ? `/assessment/result#pathway-${p.id}` : "/assessment"} className="btn-secondary text-xs px-4 py-2">
                    {r ? "Gaps and resources" : "Questionnaire A"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Experts preview (outside the study; hidden while STUDY_MODE=on) */}
      {showExperts && (
        <section aria-labelledby="experts-heading">
          <div className="flex items-end justify-between gap-3 mb-4">
            <div>
              <h2 id="experts-heading" className="text-lg font-bold">
                Experts in the Philippines
              </h2>
              <p className="text-xs opacity-55">2 per pathway · sample profiles for now</p>
            </div>
            <Link href="/experts" className="text-xs font-semibold accent-text inline-flex items-center gap-1 flex-shrink-0">
              All experts <ArrowRight size={12} />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {experts.map((e) => {
              const p = expertPathways.find((x) => x.id === e.pathway)!;
              return (
                <Link key={e.id} href={`/experts#${e.pathway}`} className="glass-card p-4 glass-hover">
                  <div className="flex items-center gap-3">
                    <span className="w-9 h-9 rounded-full text-[11px] font-bold flex items-center justify-center flex-shrink-0" style={{ background: `${p.color}1f`, color: p.color }}>
                      {e.name
                        .split(" ")
                        .map((n) => n[0])
                        .slice(0, 2)
                        .join("")}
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
                  <p className="text-[10px] mt-1 font-semibold truncate" style={{ color: p.color }}>
                    {p.name}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
