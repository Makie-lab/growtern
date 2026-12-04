import { ArrowDown, Award, BookOpen, Briefcase, ExternalLink, FlaskConical, Info, Target } from "lucide-react";
import PathwayIcon from "@/components/assessment/PathwayIcon";
import { competencyByCode, pathwayById, type PathwayId } from "@/data/study/pathways";
import { resourcesFor } from "@/data/study/resources";
import { ROLES, ROLES_SOURCE_NOTE } from "@/data/study/roles";
import { fmtDateTime, fmtLevel, fmtRank, fmtRF, fmtS, fmtWeight } from "@/lib/study/format";
import type { PathwayResult, RespondentResult } from "@/lib/study/scoring";
import { PLACEHOLDER_NOTE, PROVISIONAL_NOTE, SNAPSHOT_NOTE } from "@/data/study/resultsText";

const RESOURCE_TYPE: Record<string, string> = {
  course: "Course",
  tutorial: "Tutorial",
  documentation: "Documentation",
  practice: "Practice",
  video: "Video",
};

function names(ids: PathwayId[]) {
  const list = ids.map((id) => pathwayById[id].shortName);
  return list.length <= 2 ? list.join(" and ") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
}

function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <div className="h-1.5 rounded-full bg-[var(--tint)] overflow-hidden" aria-hidden>
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%`, background: color }} />
    </div>
  );
}

function RankBadge({ p, recommended }: { p: PathwayResult; recommended: boolean }) {
  return (
    <span className="flex flex-col items-center justify-center w-12 h-12 rounded-xl bg-[var(--tint)] flex-shrink-0">
      <span className="text-[9px] font-semibold uppercase tracking-wider opacity-50">Rank</span>
      <span className="text-lg font-bold tabular-nums leading-none">{fmtRank(p.rank)}</span>
      {(p.tied || recommended) && <span className="sr-only">{p.tied ? " (tied)" : ""}{recommended ? " (recommended)" : ""}</span>}
    </span>
  );
}

function PathwayCard({ p, recommended }: { p: PathwayResult; recommended: boolean }) {
  const pathway = pathwayById[p.pathway];
  return (
    <article id={`pathway-${p.pathway}`} className="glass-card p-5 sm:p-6 section-scroll">
      <header className="flex items-start gap-3 mb-4">
        <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${pathway.color}1f`, color: pathway.color }}>
          <PathwayIcon icon={pathway.icon} size={20} />
        </span>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold flex flex-wrap items-center gap-2">
            {pathway.name}
            {recommended && (
              <span className="text-[10px] px-2 py-0.5 rounded-full accent-bg accent-text font-semibold inline-flex items-center gap-1">
                <Award size={11} /> Recommended
              </span>
            )}
            {p.tied && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 font-semibold">Tied</span>}
          </h3>
          <p className="text-xs opacity-55">Rank {fmtRank(p.rank)} of 4</p>
        </div>
      </header>

      <div className="grid grid-cols-2 gap-4 mb-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">Match score S<sub>p</sub></p>
          <p className="text-2xl font-bold tabular-nums" style={{ color: pathway.color }}>
            {fmtS(p.S)} <span className="text-xs font-medium opacity-50">/ 5</span>
          </p>
          <Bar value={p.S} max={5} color={pathway.color} />
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">Requirement fit RF<sub>p</sub></p>
          <p className="text-2xl font-bold tabular-nums">{fmtRF(p.RF)}</p>
          <Bar value={p.RF} max={100} color={pathway.color} />
        </div>
      </div>

      <p className="text-xs mb-4 flex gap-1.5">
        <Briefcase size={13} className="flex-shrink-0 mt-0.5 opacity-60" />
        <span>
          <span className="font-semibold">Entry-level roles:</span> <span className="opacity-75">{ROLES[p.pathway].map((r) => r.title).join(", ")}</span>
        </span>
      </p>

      <h4 className="text-sm font-semibold mb-2 flex items-center gap-1.5">
        <Target size={14} /> Largest competency gaps
      </h4>
      {p.topGaps.length === 0 ? (
        <p className="text-xs opacity-65 mb-4">You meet or exceed the required level in every competency of this pathway.</p>
      ) : (
        <ol className="space-y-3 mb-4">
          {p.topGaps.map((g, i) => {
            const comp = competencyByCode[g.code];
            const resources = resourcesFor(g.code);
            return (
              <li key={g.code} className="rounded-xl border border-[var(--hairline)] p-3">
                <p className="text-sm font-medium">
                  <span className="opacity-50 mr-1 tabular-nums">{i + 1}.</span>
                  <span className="opacity-60 mr-1">{g.code}</span> {comp.name}
                </p>
                <p className="text-[11px] opacity-60 mt-0.5 tabular-nums">
                  Your level {fmtLevel(g.C)} · required {g.required} · deficit {fmtLevel(g.deficit)} · weight {fmtWeight(g.weight)} · weighted gap{" "}
                  {g.weightedGap.toFixed(3)}
                </p>
                {resources.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {resources.map((r) => (
                      <li key={r.id} className="text-xs flex items-start gap-1.5">
                        <BookOpen size={12} className="mt-0.5 flex-shrink-0 opacity-50" />
                        <span>
                          <a href={r.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="underline underline-offset-2 hover:opacity-80">
                            {r.title}
                            <ExternalLink size={10} className="inline ml-0.5 -mt-0.5 opacity-50" />
                          </a>
                          <span className="opacity-50">
                            {" "}
                            · {r.provider} · {RESOURCE_TYPE[r.type]} · free
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <details className="text-xs">
        <summary className="cursor-pointer font-semibold opacity-70">All {p.competencies.length} competencies of this pathway</summary>
        <div className="overflow-x-auto mt-3 -mx-1">
          <table className="w-full min-w-[560px]">
            <thead>
              <tr className="text-left opacity-50 border-b border-[var(--hairline)]">
                <th className="py-1.5 px-1 font-medium">Competency</th>
                <th className="py-1.5 px-1 font-medium text-right" title="Self-rating (Part III)">A</th>
                <th className="py-1.5 px-1 font-medium text-right" title="Grade score (Part II)">G</th>
                <th className="py-1.5 px-1 font-medium text-right" title="Composite score">C</th>
                <th className="py-1.5 px-1 font-medium text-right">Weight</th>
                <th className="py-1.5 px-1 font-medium text-right">Required</th>
                <th className="py-1.5 px-1 font-medium text-right">Deficit</th>
              </tr>
            </thead>
            <tbody>
              {p.competencies.map((c) => (
                <tr key={c.code} className="border-b border-[var(--hairline)] last:border-0">
                  <td className="py-1.5 px-1">
                    <span className="opacity-50 mr-1">{c.code}</span>
                    {competencyByCode[c.code].name}
                  </td>
                  <td className="py-1.5 px-1 text-right tabular-nums">{c.A}</td>
                  <td className="py-1.5 px-1 text-right tabular-nums" title={c.G === null ? "No mapped course with a final grade: C = A" : `Courses ${c.gradeCourses.join(", ")}`}>
                    {c.G === null ? "–" : fmtLevel(c.G)}
                  </td>
                  <td className="py-1.5 px-1 text-right tabular-nums font-semibold">{fmtLevel(c.C)}</td>
                  <td className="py-1.5 px-1 text-right tabular-nums">{fmtWeight(c.weight)}</td>
                  <td className="py-1.5 px-1 text-right tabular-nums">{c.required}</td>
                  <td className={`py-1.5 px-1 text-right tabular-nums ${c.meetsRequired ? "text-emerald-600" : "text-amber-700"}`}>
                    {c.meetsRequired ? "met" : fmtLevel(c.deficit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </article>
  );
}

/**
 * The recommended career pathway with its entry-level roles, then the readiness ranking,
 * scores, gaps and gap-linked resources (Chapter 3, Section 3.6.6).
 */
export default function ResultsView({ result, submittedAt }: { result: RespondentResult; submittedAt: Date | null }) {
  const recommended = new Set(result.recommended);
  const tiedTop = result.recommended.length > 1;
  const top = result.pathways[0];

  return (
    <div className="space-y-6">
      <section className="glass-card p-6 sm:p-8 relative overflow-hidden" aria-labelledby="recommendation-heading">
        <div
          className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none"
          style={{ background: pathwayById[result.recommended[0]].color }}
        />
        <div className="relative">
          <p className="eyebrow mb-2 flex items-center gap-1.5">
            <Award size={14} /> {tiedTop ? "Recommended career pathways (tied)" : "Recommended career pathway"}
          </p>
          <h2 id="recommendation-heading" className="text-3xl sm:text-4xl font-bold tracking-tight">
            {result.recommended.map((id, i) => (
              <span key={id} style={{ color: pathwayById[id].color }}>
                {i > 0 && <span className="opacity-40 text-2xl"> and </span>}
                {pathwayById[id].shortName}
              </span>
            ))}
          </h2>
          <p className="text-sm opacity-65 mt-3 max-w-2xl">
            {tiedTop
              ? `${names(result.recommended)} have the same match score (Sₚ ${fmtS(top.S)} of 5), so they share the top rank.`
              : `${pathwayById[top.pathway].shortName} has your highest match score (Sₚ ${fmtS(top.S)} of 5; requirement fit ${fmtRF(top.RF)}).`}{" "}
            The match score combines your course grades (Part II) and your self-ratings (Part III), weighted by how often entry-level job postings ask for each
            competency.
          </p>

          <div className="mt-5 space-y-4">
            {result.recommended.map((id) => {
              const color = pathwayById[id].color;
              return (
                <div key={id}>
                  <p className="text-[11px] font-semibold uppercase tracking-wider opacity-60 mb-2 flex items-center gap-1.5">
                    <Briefcase size={13} /> {tiedTop ? `Entry-level roles in ${pathwayById[id].shortName}` : "Entry-level roles to look for"}
                  </p>
                  <ul className="flex flex-wrap gap-2">
                    {ROLES[id].map((r) => (
                      <li key={r.title} className="rounded-xl border px-3 py-1.5 text-sm" style={{ borderColor: `${color}55`, background: `${color}12` }}>
                        <span className="font-semibold">{r.title}</span>
                        {r.alsoCalled && <span className="block text-[10px] opacity-60">{r.alsoCalled}</span>}
                      </li>
                    ))}
                  </ul>
                  <a href={`#pathway-${id}`} className="text-xs font-semibold accent-text inline-flex items-center gap-1 mt-2">
                    Your gaps and free resources for {pathwayById[id].shortName} <ArrowDown size={12} />
                  </a>
                </div>
              );
            })}
            <p className="text-[11px] opacity-55 max-w-2xl">{ROLES_SOURCE_NOTE}</p>
          </div>
          {submittedAt && <p className="text-[11px] opacity-45 mt-3">Submitted {fmtDateTime(submittedAt)} (Philippine time)</p>}
        </div>
      </section>

      <p className="glass-card-subtle p-4 text-xs leading-relaxed flex gap-2">
        <Info size={16} className="flex-shrink-0 opacity-60" />
        <span>{SNAPSHOT_NOTE}</span>
      </p>
      {(result.modelKind === "provisional" || result.modelKind === "placeholder") && (
        <p className="glass-card-subtle p-4 text-xs leading-relaxed flex gap-2 border border-amber-500/30">
          <FlaskConical size={16} className="flex-shrink-0 text-amber-600" />
          <span>{result.modelKind === "placeholder" ? PLACEHOLDER_NOTE : PROVISIONAL_NOTE}</span>
        </p>
      )}

      <section aria-labelledby="ranking-heading">
        <h2 id="ranking-heading" className="text-lg font-bold mb-3">
          Readiness ranking
        </h2>
        <ol className="glass-card divide-y divide-[var(--hairline)]">
          {result.pathways.map((p) => {
            const pathway = pathwayById[p.pathway];
            return (
              <li key={p.pathway}>
                <a href={`#pathway-${p.pathway}`} className="flex items-center gap-3 px-4 sm:px-5 py-3 hover:bg-[var(--tint)]">
                  <RankBadge p={p} recommended={recommended.has(p.pathway)} />
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${pathway.color}1f`, color: pathway.color }}>
                    <PathwayIcon icon={pathway.icon} size={16} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">
                      {pathway.shortName}
                      {p.tied && <span className="ml-2 text-[10px] font-semibold text-amber-700">tied</span>}
                    </p>
                    <div className="max-w-xs mt-1">
                      <Bar value={p.S} max={5} color={pathway.color} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums">{fmtS(p.S)}</p>
                    <p className="text-[10px] opacity-55 tabular-nums">fit {fmtRF(p.RF)}</p>
                  </div>
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="pathways-heading" className="space-y-4">
        <h2 id="pathways-heading" className="text-lg font-bold">
          Scores, gaps and free resources by pathway
        </h2>
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {result.pathways.map((p) => (
            <PathwayCard key={p.pathway} p={p} recommended={recommended.has(p.pathway)} />
          ))}
        </div>
      </section>

      <details className="glass-card p-5 text-xs leading-relaxed">
        <summary className="cursor-pointer font-semibold text-sm">How these scores are computed</summary>
        <ul className="list-disc pl-5 mt-3 space-y-1.5 opacity-75">
          <li>
            Composite score: C = (A + G) / 2, where A is your Part III self-rating and G is the average converted grade of the mapped Part II courses that have a final
            grade. Without such a course, C = A.
          </li>
          <li>Match score: S<sub>p</sub> = Σ weight × C over the competencies of the pathway (0 to 5).</li>
          <li>Requirement fit: RF<sub>p</sub> = 100% × Σ weight × min(C / required level, 1).</li>
          <li>Deficit = max(0, required level − C). Gaps are ranked by weight × deficit; the three largest are shown with free resources.</li>
          <li>Ties: match scores are compared to 6 decimals; tied pathways share the average rank.</li>
          <li>Recommended career pathway: the pathway with the best rank (with a tie, every pathway that shares it). Its entry-level roles are the job titles of the postings the weights were built from.</li>
          <li>
            Weights and required levels: model <code>{result.modelVersion}</code>
            {result.modelKind === "provisional"
              ? " (provisional, pilot test only)."
              : result.modelKind === "placeholder"
                ? " (placeholder, built from made-up job postings)."
                : ", built from coded job postings before data collection."}
          </li>
        </ul>
        <p className="mt-3 opacity-60">The system does not record which learning resources you open.</p>
      </details>
    </div>
  );
}
