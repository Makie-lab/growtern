import Link from "next/link";
import { ArrowRight, BadgeCheck, BookOpen, ClipboardCheck, MapPin, Scale, Target, UserRound, Users } from "lucide-react";
import BlueprintFigure from "@/components/BlueprintFigure";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/auth/session";
import { getDb } from "@/lib/db";
import { fmtRank, fmtRF, fmtS } from "@/lib/study/format";
import { loadState, progressOf } from "@/lib/study/service";
import { expertsUnlockedFor } from "@/lib/study/experts-access";
import { pathwayById, pathways } from "@/data/study/pathways";
import { ROLES } from "@/data/study/roles";
import { expertPathways, experts } from "@/data/experts";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    href: "/assessment",
    Icon: ClipboardCheck,
    title: "Questionnaire A",
    body: "Rate yourself on 22 competencies and enter your grades in 17 BSIT courses. About 30 to 40 minutes.",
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
    title: "Readiness ranking",
    body: "The four pathways ranked by your match score, with your requirement fit for each.",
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
  const showExperts = await expertsUnlockedFor(await getDb(), account?.accountId);
  const features = showExperts ? [...FEATURES, EXPERTS_FEATURE] : FEATURES;

  const primaryCta = !account
    ? { href: "/assessment", label: "Start Questionnaire A" }
    : result
      ? { href: "/assessment/result", label: "View your results" }
      : progress.started
        ? { href: "/assessment/take", label: "Continue Questionnaire A" }
        : { href: "/assessment/take", label: "Start Questionnaire A" };

  return (
    <div className="space-y-16">
      {/* Masthead */}
      <header>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
          <h1 className="text-[2.4rem] sm:text-6xl xl:text-7xl">
            Find your
            <br />
            IT career pathway
          </h1>
          <p className="text-[15px] leading-relaxed lg:text-right max-w-sm">
            Career pathway recommendation for BSIT Graduating Students and BSIT Fresh Graduates of PUP Quezon City.
            <br />
            <span className="font-semibold">AHP-weighted competency matching.</span>
          </p>
        </div>
        <div className="ms-rule" aria-hidden />
      </header>

      {/* Intro + figure */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-10 items-start">
        <div className="space-y-8">
          <div>
            <p className="eyebrow mb-4">{account ? `Welcome back${firstName ? `, ${firstName}` : ""}` : "Career pathway recommendation for BSIT students"}</p>
            <p className="ms-dropcap text-[17px] leading-[1.7] text-justify">
              Rate your competencies and enter your grades. GrowTern ranks Software Development, Technical Support, Systems Analysis and Data with AHP
              weights from entry-level job postings, and links free resources to your largest gaps.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={primaryCta.href} className="btn-primary">
              {primaryCta.label} <ArrowRight size={14} />
            </Link>
            {!account && (
              <Link href="/sign-up?redirect_url=%2Fassessment%2Ftake" className="btn-secondary">
                Create personal account
              </Link>
            )}
          </div>

          {/* Status card */}
          <div className="ms-figure p-6 pl-10" data-fig="FIG_002">
            {result ? (
              <>
                <p className="ms-meta mb-2">Recommended career pathway</p>
                {result.recommended.map((id) => (
                  <div key={id} className="mb-2">
                    <p className="font-mono text-2xl uppercase leading-tight" style={{ color: pathwayById[id].color }}>
                      {pathwayById[id].shortName}
                    </p>
                    <p className="text-sm opacity-75">
                      {ROLES[id]
                        .slice(0, 3)
                        .map((r) => r.title)
                        .join(", ")}
                      , and more
                    </p>
                  </div>
                ))}
                <p className="text-sm opacity-70 mb-4">
                  {result.recommended.length > 1 ? "Tied for the top rank" : `Match score ${fmtS(result.pathways[0].S)} · fit ${fmtRF(result.pathways[0].RF)}`}
                </p>
                <Link href="/assessment/result" className="font-mono text-[11px] uppercase tracking-[0.06em] accent-text inline-flex items-center gap-1 hover:underline">
                  See your results <ArrowRight size={12} />
                </Link>
              </>
            ) : (
              <>
                <p className="ms-meta mb-3">How it works</p>
                <ol className="space-y-2.5">
                  {["Create your account, then give your consent", "Answer Parts I to IV: profile, challenges, self-ratings, grades", "See your readiness ranking, gaps, resources and experts", "Answer Part V (usability)"].map((step, i) => (
                    <li key={step} className="ms-leader text-[15px]">
                      <span className="font-mono text-[12px] accent-text">{i + 1}.</span>
                      <span>{step}</span>
                      <span className="ms-leader-fill" aria-hidden />
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        </div>

        <figure className="ms-figure px-6 sm:px-10 py-6" data-fig="FIG_001" data-caption="Posting-based AHP">
          <BlueprintFigure className="w-full h-auto" />
          <figcaption className="text-sm opacity-70 mt-2 max-w-md">
            Coded entry-level job postings give each competency its AHP weight. Your weighted competency scores then rank the four pathways from
            highest to lowest match score.
          </figcaption>
        </figure>
      </section>

      {/* Features, as a table of contents */}
      <section aria-labelledby="features-heading">
        <SectionHead id="features-heading" title="What you can do" meta={`Features: ${features.length}`} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
          {features.map(({ href, Icon, title, body }, i) => (
            <Link key={title} href={href} className="group block">
              <h3 className="text-[15px] mb-2 flex items-center gap-2 group-hover:text-[var(--accent)] transition-colors">
                <span className="opacity-60">{i + 1}.</span> {title}
              </h3>
              <p className="text-[15px] leading-relaxed opacity-75 mb-2 pl-6">{body}</p>
              <span className="ms-leader pl-6 font-mono text-[11px] uppercase tracking-[0.06em] accent-text">
                <Icon size={12} aria-hidden /> Open
                <span className="ms-leader-fill" aria-hidden />
                <ArrowRight size={12} className="group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* The four pathways */}
      <section aria-labelledby="pathways-heading">
        <SectionHead
          id="pathways-heading"
          title="The four pathways"
          meta="22 competencies · levels 1 to 5"
          link={{ href: "/career-path", label: "Readiness ranking" }}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {pathways.map((p, n) => {
            const r = result?.pathways.find((x) => x.pathway === p.id);
            return (
              <article key={p.id} className="glass-card p-6 flex flex-col">
                <div className="flex items-start gap-3 mb-3">
                  <span className="w-10 h-10 flex items-center justify-center flex-shrink-0 border" style={{ background: `${p.color}14`, color: p.color, borderColor: `${p.color}55` }}>
                    <PathwayIcon icon={p.icon} size={18} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px]">
                      <span className="opacity-50">{n + 1}.</span> {p.name}
                    </h3>
                    <p className="text-sm opacity-70 leading-relaxed mt-1">{p.description}</p>
                  </div>
                </div>
                <ul className="mb-5 mt-1 space-y-1">
                  {p.competencies.map((c) => (
                    <li key={c.code} className="ms-leader text-sm">
                      <span className="font-mono text-[11px] opacity-60 w-8 flex-shrink-0">{c.code}</span>
                      <span className="opacity-85">{c.name}</span>
                      <span className="ms-leader-fill" aria-hidden />
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4 border-t border-dashed border-[var(--hairline-strong)]">
                  <p className="text-sm">
                    {r ? (
                      <>
                        <span className="tabular-nums" style={{ color: p.color }}>
                          Rank {fmtRank(r.rank)}
                        </span>
                        <span className="opacity-60">
                          {" "}
                          · S {fmtS(r.S)} · fit {fmtRF(r.RF)}
                        </span>
                      </>
                    ) : (
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-55">{p.competencies.length} competencies</span>
                    )}
                  </p>
                  <Link href={r ? `/assessment/result#pathway-${p.id}` : "/assessment"} className="btn-secondary">
                    {r ? "Gaps and resources" : "Questionnaire A"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Experts preview (while STUDY_MODE=on, only after Questionnaire A is submitted) */}
      {showExperts && (
        <section aria-labelledby="experts-heading">
          <SectionHead
            id="experts-heading"
            title="Experts in the Philippines"
            meta="2 per pathway · sample profiles"
            link={{ href: "/experts", label: "All experts" }}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-1">
            {experts.map((e) => {
              const p = expertPathways.find((x) => x.id === e.pathway)!;
              return (
                <Link key={e.id} href={`/experts#${e.pathway}`} className="ms-leader group py-2.5 border-b border-dashed border-[var(--hairline)]">
                  <span className="w-2 h-2 flex-shrink-0 self-center" style={{ background: p.color }} aria-hidden />
                  <span className="min-w-0">
                    <span className="text-[15px] group-hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1">
                      {e.name} {e.verified && <BadgeCheck size={13} className="text-emerald-600" />}
                    </span>
                    <span className="block text-[11px] opacity-60 truncate">
                      {e.title} · {p.name}
                    </span>
                  </span>
                  <span className="ms-leader-fill" aria-hidden />
                  <span className="text-[11px] opacity-60 flex items-center gap-1 flex-shrink-0">
                    <MapPin size={11} aria-hidden /> {e.location}
                  </span>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

/** "TITLE ———————— [ META ]" heading used for each home section. */
function SectionHead({ id, title, meta, link }: { id: string; title: string; meta: string; link?: { href: string; label: string } }) {
  return (
    <div className="mb-8">
      <div className="ms-toc-head">
        <h2 id={id} className="text-[17px] sm:text-xl">
          {title}
        </h2>
        <span className="ms-toc-line hidden sm:block" aria-hidden />
        <span className="ms-meta hidden sm:inline">[ {meta} ]</span>
      </div>
      {link && (
        <Link href={link.href} className="mt-2 font-mono text-[11px] uppercase tracking-[0.06em] accent-text inline-flex items-center gap-1 hover:underline">
          {link.label} <ArrowRight size={12} />
        </Link>
      )}
    </div>
  );
}
