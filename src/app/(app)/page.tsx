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
import BlueprintFigure from "@/components/BlueprintFigure";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { getAccount } from "@/lib/account";
import { getCareerProfile } from "@/lib/careerProfile";
import { getDb } from "@/server/db";
import { listAttempts } from "@/server/assessments";
import { ITEMS_PER_PATHWAY, pathwayById, pathways, TOTAL_ITEMS } from "@/data/assessment/pathways";
import { experts } from "@/data/experts";

const FEATURES = [
  {
    href: "/assessment",
    Icon: ClipboardCheck,
    title: "200-item assessment",
    body: `4 pathways × ${ITEMS_PER_PATHWAY} items. Take one pathway at a time or all four in one sitting.`,
  },
  {
    href: "/career-path#ahp",
    Icon: Scale,
    title: "AHP-weighted competency",
    body: "Scores are weighted with the Analytic Hierarchy Process, so the skills that matter most count most.",
  },
  {
    href: "/career-path",
    Icon: Target,
    title: "Career path identification",
    body: "Each of 12 careers has its own AHP weights. Your best fit becomes your identified career path.",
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
    body: "Your own profile, test history and career path in one place.",
  },
];

export default async function HomePage() {
  const account = await getAccount();
  const [profile, attempts] = account
    ? await Promise.all([getCareerProfile(account.id), getDb().then((db) => listAttempts(db, account.id))])
    : [null, []];
  const career = profile?.combined?.careerPath.primary ?? null;
  const firstName = account?.fullName?.split(" ")[0];

  return (
    <div className="space-y-16">
      {/* Masthead */}
      <header>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 mb-6">
          <h1 className="text-[2.6rem] sm:text-6xl xl:text-7xl">
            Find your
            <br />
            IT career path
          </h1>
          <p className="text-[15px] leading-relaxed lg:text-right max-w-sm">
            A {TOTAL_ITEMS}-item competency manual for students, graduates and employees in the Philippines.
            <br />
            <span className="font-semibold">Scored with AHP. Reviewed by experts.</span>
          </p>
        </div>
        <div className="ms-rule" aria-hidden />
      </header>

      {/* Intro + figure */}
      <section className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)] gap-10 items-start">
        <div className="space-y-8">
          <div>
            <p className="eyebrow mb-4">{account ? `Welcome back${firstName ? `, ${firstName}` : ""}` : "Career assessment for IT pathways"}</p>
            <p className="ms-dropcap text-[17px] leading-[1.7] text-justify">
              Have you ever wondered which IT career actually fits you? Take a {TOTAL_ITEMS}-item competency test in
              Data Analytics, Software Development, Networking or Cybersecurity. GrowTern scores it with AHP, names the
              career you fit best, and connects you with experts in the Philippines.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/assessment" className="btn-primary">
              {attempts.length ? "Take another test" : "Start the assessment"} <ArrowRight size={14} />
            </Link>
            {!account && (
              <Link href="/sign-up" className="btn-secondary">
                Create personal account
              </Link>
            )}
          </div>

          {/* Status card */}
          <div className="ms-figure p-6 pl-10" data-fig="FIG_002">
            {career ? (
              <>
                <p className="ms-meta mb-2">Your career path</p>
                <p className="font-mono text-2xl uppercase leading-tight" style={{ color: pathwayById[career.pathway].color }}>{career.title}</p>
                <p className="text-sm opacity-70 mt-1 mb-4">AHP fit {career.fit}/100 · {pathwayById[career.pathway].name}</p>
                <Link href="/career-path" className="font-mono text-[11px] uppercase tracking-[0.06em] accent-text inline-flex items-center gap-1 hover:underline">
                  See why <ArrowRight size={12} />
                </Link>
              </>
            ) : (
              <>
                <p className="ms-meta mb-3">How it works</p>
                <ol className="space-y-2.5">
                  {["Pick one or more pathways", "Answer the multiple-choice test", "Get your AHP score & career path", "Talk to an expert"].map((step, i) => (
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

        <figure className="ms-figure px-6 sm:px-10 py-6" data-fig="FIG_001" data-caption="AHP hierarchy">
          <BlueprintFigure className="w-full h-auto" />
          <figcaption className="text-sm opacity-70 mt-2 max-w-md">
            Each pathway breaks into five weighted competencies. Every career weighs them differently, and the career
            with the highest fit becomes your identified path.
          </figcaption>
        </figure>
      </section>

      {/* Features, as a table of contents */}
      <section aria-labelledby="features-heading">
        <SectionHead id="features-heading" title="What you can do" meta={`Features: ${FEATURES.length}`} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8">
          {FEATURES.map(({ href, Icon, title, body }, i) => (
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

      {/* Pathway tests */}
      <section aria-labelledby="pathways-heading">
        <SectionHead
          id="pathways-heading"
          title="Pathway tests"
          meta={`${pathways.length} × ${ITEMS_PER_PATHWAY} items`}
          link={{ href: "/assessment", label: `Full ${TOTAL_ITEMS}-item test` }}
        />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {pathways.map((p, n) => {
            const latest = profile?.latest[p.id];
            return (
              <article key={p.id} className="glass-card p-6 flex flex-col">
                <div className="flex items-start gap-3 mb-3">
                  <span className="w-10 h-10 flex items-center justify-center flex-shrink-0 border" style={{ background: `${p.color}14`, color: p.color, borderColor: `${p.color}55` }}>
                    <PathwayIcon icon={p.icon} size={18} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px]"><span className="opacity-50">{n + 1}.</span> {p.name}</h3>
                    <p className="text-sm opacity-70 leading-relaxed mt-1">{p.description}</p>
                  </div>
                </div>
                <ul className="mb-5 mt-1 space-y-1">
                  {p.competencies.map((c) => (
                    <li key={c.id} className="ms-leader text-sm">
                      <span className="opacity-80">{c.name}</span>
                      <span className="ms-leader-fill" aria-hidden />
                      <span className="tabular-nums text-[12px]">{(c.weight * 100).toFixed(0)}%</span>
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4 border-t border-dashed border-[var(--hairline-strong)]">
                  <p className="text-sm">
                    {latest ? (
                      <>
                        <span className="tabular-nums text-lg" style={{ color: p.color }}>{latest.ahpScore}</span>
                        <span className="opacity-60"> / 100 · {latest.level}</span>
                      </>
                    ) : (
                      <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-50">Not taken yet</span>
                    )}
                  </p>
                  <Link href={`/assessment/take?pathways=${p.id}`} className="btn-secondary">
                    {latest ? "Retake" : "Take test"}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Experts preview */}
      <section aria-labelledby="experts-heading">
        <SectionHead
          id="experts-heading"
          title="Experts in the Philippines"
          meta="2 per pathway · sample profiles"
          link={{ href: "/experts", label: "All experts" }}
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-1">
          {experts.map((e) => {
            const p = pathwayById[e.pathway];
            return (
              <Link key={e.id} href={`/experts#${e.pathway}`} className="ms-leader group py-2.5 border-b border-dashed border-[var(--hairline)]">
                <span className="w-2 h-2 flex-shrink-0 self-center" style={{ background: p.color }} aria-hidden />
                <span className="min-w-0">
                  <span className="text-[15px] group-hover:text-[var(--accent)] transition-colors inline-flex items-center gap-1">
                    {e.name} {e.verified && <BadgeCheck size={13} className="text-emerald-600" />}
                  </span>
                  <span className="block text-[11px] opacity-60 truncate">{e.title} · {p.name}</span>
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

      {/* Recent tests */}
      {account && attempts.length > 0 && (
        <section aria-labelledby="recent-heading">
          <SectionHead id="recent-heading" title="Recent tests" meta={`Sessions: ${attempts.length}`} />
          <ol>
            {attempts.slice(0, 3).map((a, i) => (
              <li key={a.id}>
                <Link href={`/assessment/result/${a.id}`} className="ms-leader group py-3 border-b border-dashed border-[var(--hairline)]">
                  <span className="ms-index">{i + 1}.</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] truncate group-hover:text-[var(--accent)]">{a.career_title}</span>
                    <span className="block text-[11px] opacity-55 truncate">{a.pathways.map((id) => pathwayById[id].name).join(", ")}</span>
                  </span>
                  <span className="ms-leader-fill" aria-hidden />
                  <span className="tabular-nums text-lg">{a.overall_score}</span>
                  <ArrowRight size={14} className="opacity-40 self-center" />
                </Link>
              </li>
            ))}
          </ol>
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
        <h2 id={id} className="text-[17px] sm:text-xl">{title}</h2>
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
