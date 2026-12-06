import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import ExpertCard from "@/components/experts/ExpertCard";
import { expertPathways, expertsFor } from "@/data/experts";
import type { PathwayId } from "@/data/study/pathways";

/**
 * The practitioners of the respondent's recommended pathway(s), shown on the results page
 * after Questionnaire A is submitted. They are not part of the scoring or of Ho1 to Ho3.
 */
export default function RecommendedExperts({ recommended }: { recommended: PathwayId[] }) {
  const groups = expertPathways.filter((p) => recommended.includes(p.id));
  return (
    <section aria-labelledby="experts-heading" className="space-y-4">
      <div className="ms-toc-head">
        <h2 id="experts-heading" className="text-lg flex items-center gap-2">
          <Users size={16} aria-hidden /> Talk to an expert
        </h2>
        <span className="ms-toc-line hidden sm:block" aria-hidden />
        <Link href="/experts" className="ms-meta hover:text-[var(--accent)] inline-flex items-center gap-1">
          All experts <ArrowRight size={12} />
        </Link>
      </div>
      <p className="text-[15px] opacity-75 max-w-2xl">
        Philippines-based practitioners in {groups.map((g) => g.name).join(" and ")} who can talk with you about your next steps. A consultation request never
        includes your answers or results. These profiles are samples until the research team adds real, consenting practitioners.
      </p>
      {groups.map((g) => (
        <div key={g.id} className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {expertsFor(g.id).map((e) => (
            <ExpertCard key={e.id} expert={e} color={g.color} />
          ))}
        </div>
      ))}
    </section>
  );
}
