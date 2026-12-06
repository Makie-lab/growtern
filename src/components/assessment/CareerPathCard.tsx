import { Target, TrendingUp, TrendingDown } from "lucide-react";
import { pathwayById } from "@/data/assessment/pathways";
import type { AssessmentResult } from "@/lib/scoring";

export default function CareerPathCard({ result, heading = "Your identified career path" }: { result: AssessmentResult; heading?: string }) {
  const { primary, alternatives, confidence, margin } = result.careerPath;
  const pathway = pathwayById[primary.pathway];

  return (
    <div className="ms-figure p-6 sm:p-8 sm:pl-12" data-fig="FIG_CAREER" data-caption={pathway.name}>
      <div className="relative grid grid-cols-1 md:grid-cols-[1fr_auto] gap-6">
        <div>
          <p className="eyebrow mb-2 flex items-center gap-1.5">
            <Target size={14} /> {heading}
          </p>
          <h2 className="text-3xl sm:text-5xl" style={{ color: pathway.color }}>
            {primary.title}
          </h2>
          <p className="text-[15px] leading-relaxed opacity-80 mt-3 max-w-xl">{primary.description}</p>
          <div className="flex flex-wrap gap-2 mt-4 text-[11px]">
            <span className="px-2 py-1 accent-bg accent-text uppercase tracking-[0.05em]">{pathway.name}</span>
            <span className="px-2 py-1 border border-[var(--hairline-strong)] bg-[var(--paper)] uppercase tracking-[0.05em]">AHP fit {primary.fit}/100</span>
            <span className="px-2 py-1 border border-[var(--hairline-strong)] bg-[var(--paper)] uppercase tracking-[0.05em]">
              {confidence} confidence (+{margin} vs next)
            </span>
          </div>
          {alternatives.length > 0 && (
            <p className="text-sm opacity-75 mt-4">
              Also a good fit: {alternatives.map((a) => `${a.title} (${a.fit})`).join(" · ")}
            </p>
          )}
        </div>
        <div className="flex md:flex-col gap-6 md:text-right md:pr-6">
          <div>
            <p className="text-5xl tabular-nums accent-text">{result.overallScore}</p>
            <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">Overall AHP score</p>
          </div>
        </div>
      </div>
      <div className="relative grid grid-cols-1 sm:grid-cols-2 gap-4 mt-6 pt-5 border-t border-dashed border-[var(--hairline-strong)] text-sm">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] mb-1 flex items-center gap-1.5 text-emerald-600">
            <TrendingUp size={14} /> Strengths
          </p>
          <p className="opacity-80">{result.strengths.join(" · ")}</p>
        </div>
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.06em] mb-1 flex items-center gap-1.5 text-amber-600">
            <TrendingDown size={14} /> Focus areas
          </p>
          <p className="opacity-80">{result.gaps.join(" · ")}</p>
        </div>
      </div>
    </div>
  );
}
