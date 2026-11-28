import { ExternalLink } from "lucide-react";
import PathwayIcon from "./PathwayIcon";
import { pathwayByCode } from "@/data/assessment/pathways";
import { readinessLabel, type GapRow, type RankingRow, type ScoreRow } from "@/lib/questionnaire";

const f = (v: number | null, d = 2) => (v === null ? "—" : v.toFixed(d));

/** One pathway of the results: competency scores (A, G, C, R), weights, and the top gaps with free resources. */
export default function PathwayBreakdown({ row, scores, gaps }: { row: RankingRow; scores: ScoreRow[]; gaps: GapRow[] }) {
  const pathway = pathwayByCode[row.code];
  const mine = scores.filter((s) => s.pathway_id === row.pathway_id);
  const myGaps = gaps.filter((g) => g.pathway_id === row.pathway_id);
  return (
    <article className="glass-card p-5 sm:p-6">
      <header className="flex items-start gap-3 mb-5">
        <span className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${pathway.color}1f`, color: pathway.color }}>
          <PathwayIcon icon={pathway.icon} size={20} />
        </span>
        <div className="flex-1">
          <h3 className="font-semibold">{pathway.name}</h3>
          <p className="text-[11px] opacity-50">Rank {Number(row.readiness_rank)} · requirement fit {f(row.requirement_fit, 1)}% · {readinessLabel(row.requirement_fit)}</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-bold tabular-nums" style={{ color: pathway.color }}>{row.match_score.toFixed(2)}</p>
          <p className="text-[10px] font-semibold uppercase tracking-wider opacity-60">Match / 5</p>
        </div>
      </header>

      <div className="overflow-x-auto -mx-1">
        <table className="w-full text-xs min-w-[520px]">
          <thead>
            <tr className="text-left opacity-50 border-b border-[var(--hairline)]">
              <th className="py-2 px-1 font-medium">Competency</th>
              <th className="py-2 px-1 font-medium text-right">AHP weight</th>
              <th className="py-2 px-1 font-medium text-right">Self</th>
              <th className="py-2 px-1 font-medium text-right">Grade</th>
              <th className="py-2 px-1 font-medium w-[28%]">Your score vs required</th>
            </tr>
          </thead>
          <tbody>
            {mine.map((s) => (
              <tr key={s.code} className="border-b border-[var(--hairline)] last:border-0">
                <td className="py-2 px-1">{s.name}</td>
                <td className="py-2 px-1 text-right tabular-nums">{(s.ahp_weight * 100).toFixed(1)}%</td>
                <td className="py-2 px-1 text-right tabular-nums">{s.a_score.toFixed(0)}</td>
                <td className="py-2 px-1 text-right tabular-nums opacity-70">{f(s.g_score)}</td>
                <td className="py-2 px-1">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 h-1.5 rounded-full bg-[var(--tint)]">
                      <div className="h-full rounded-full" style={{ width: `${(s.c_score / 5) * 100}%`, background: pathway.color, opacity: s.c_score >= s.required_level ? 1 : 0.55 }} />
                      <span className="absolute -top-1 w-0.5 h-3.5 bg-[var(--foreground)] opacity-60" style={{ left: `${(s.required_level / 5) * 100}%` }} title={`Required level ${s.required_level}`} />
                    </div>
                    <span className="tabular-nums w-14 text-right">{s.c_score.toFixed(2)} / {s.required_level}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-40 mt-5 mb-2">What to improve first</p>
      {myGaps.length === 0 ? (
        <p className="text-xs opacity-60">You meet the required level in every competency of this pathway.</p>
      ) : (
        <ol className="space-y-3">
          {myGaps.map((g) => (
            <li key={g.code} className="text-xs">
              <p className="font-semibold">
                {g.gap_rank}. {g.name} <span className="font-normal opacity-60">· your score {g.c_score.toFixed(2)}, required {g.required_level}, gap {g.deficit.toFixed(2)}</span>
              </p>
              <ul className="mt-1 space-y-1">
                {g.resources.map((r) => (
                  <li key={r.url}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 accent-text hover:underline">
                      {r.title} <ExternalLink size={11} />
                    </a>
                    <span className="opacity-50"> · {r.provider}, free {r.resource_type}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
