import { Target, TrendingUp, TrendingDown } from "lucide-react";
import { pathwayByCode } from "@/data/assessment/pathways";
import { readinessLabel, type GapRow, type RankingRow, type ScoreRow } from "@/lib/questionnaire";

/**
 * Headline of the results: the pathway the respondent is most ready for now (highest AHP match
 * score), its requirement fit, the other pathways, strengths and the top gaps.
 */
export default function CareerPathCard({
  ranking,
  scores = [],
  gaps = [],
  heading = "The pathway you are most ready for now",
}: {
  ranking: RankingRow[];
  scores?: ScoreRow[];
  gaps?: GapRow[];
  heading?: string;
}) {
  const top = ranking[0];
  if (!top) return null;
  const pathway = pathwayByCode[top.code];
  const tied = ranking.filter((r) => r.readiness_rank === top.readiness_rank).length > 1;
  const mine = scores.filter((s) => s.pathway_id === top.pathway_id);
  const strengths = mine
    .filter((s) => s.c_score >= s.required_level)
    .sort((a, b) => b.ahp_weight - a.ahp_weight)
    .slice(0, 2)
    .map((s) => s.name);
  const focus = gaps.filter((g) => g.pathway_id === top.pathway_id).slice(0, 2).map((g) => g.name);

  return (
    <div className="glass-card p-6 sm:p-8 relative overflow-hidden">
      <div className="absolute -top-20 -right-20 w-64 h-64 rounded-full opacity-20 blur-3xl pointer-events-none" style={{ background: pathway.color }} />
      <div className="relative grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="eyebrow mb-2 flex items-center gap-1.5">
            <Target size={14} /> {heading}
          </p>
          <h2 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: pathway.color }}>{pathway.name}</h2>
          <p className="text-sm opacity-60 mt-2 max-w-xl">{pathway.description}</p>
          <div className="flex flex-wrap gap-2 mt-4 text-[11px]">
            <span className="px-2 py-0.5 rounded-full accent-bg accent-text font-semibold">Rank {Number(top.readiness_rank)} of 4{tied ? " (tied)" : ""}</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--tint)]">Match score {top.match_score.toFixed(2)} / 5</span>
            <span className="px-2 py-0.5 rounded-full bg-[var(--tint)]">{readinessLabel(top.requirement_fit)}</span>
          </div>
          {ranking.length > 1 && (
            <p className="text-xs opacity-60 mt-4">
              Next: {ranking.slice(1).map((r) => `${pathwayByCode[r.code].name} (${r.match_score.toFixed(2)})`).join(" · ")}
            </p>
          )}
        </div>
        <div className="flex md:flex-col gap-6 md:text-right">
          <div>
            <p className="text-4xl font-bold tabular-nums">{top.requirement_fit === null ? "—" : `${top.requirement_fit.toFixed(0)}%`}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">Requirement fit</p>
          </div>
        </div>
      </div>
      {(strengths.length > 0 || focus.length > 0) && (
        <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-5 border-t border-[var(--hairline)] text-xs">
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5 text-emerald-600"><TrendingUp size={14} /> Already at the required level</p>
            <p className="opacity-70">{strengths.length ? strengths.join(" · ") : "None yet"}</p>
          </div>
          <div>
            <p className="font-semibold mb-1 flex items-center gap-1.5 text-amber-600"><TrendingDown size={14} /> Improve first</p>
            <p className="opacity-70">{focus.length ? focus.join(" · ") : "No gaps in this pathway"}</p>
          </div>
        </div>
      )}
      <p className="relative text-[11px] opacity-50 mt-5">
        A snapshot of current readiness, not a final career verdict. It does not measure your interests, so weigh it together with your own goals
        and advice from your professors.
      </p>
    </div>
  );
}
