import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { pathwayByCode, type PathwayCode } from "@/data/assessment/pathways";

export interface SessionRow {
  id: number;
  label: string;
  detail?: string;
  topCode?: PathwayCode;
  matchScore?: number;
  requirementFit?: number | null;
  date?: Date | string;
}

/** The respondent's submission(s): recommended pathway, match score, requirement fit, date. */
export default function TestSessions({ rows, title = "Your submission" }: { rows: SessionRow[]; title?: string }) {
  return (
    <section className="glass-card p-5">
      <h2 className="font-semibold mb-3">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm opacity-50">Your submitted questionnaire will appear here.</p>
      ) : (
        <div className="overflow-x-auto -mx-1">
          <table className="w-full text-xs min-w-[520px]">
            <thead>
              <tr className="text-left opacity-50 border-b border-[var(--hairline)]">
                <th className="py-2 px-1 font-medium">Questionnaire</th>
                <th className="py-2 px-1 font-medium">Most ready for</th>
                <th className="py-2 px-1 font-medium text-right">Match score</th>
                <th className="py-2 px-1 font-medium text-right">Requirement fit</th>
                <th className="py-2 px-1 font-medium text-right">Date</th>
                <th className="py-2 px-1" />
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const p = r.topCode ? pathwayByCode[r.topCode] : null;
                return (
                  <tr key={r.id} className="border-b border-[var(--hairline)] last:border-0">
                    <td className="py-2.5 px-1">
                      <Link href={`/assessment/result/${r.id}`} className="font-medium hover:underline">{r.label}</Link>
                      {r.detail && <p className="text-[10px] opacity-50">{r.detail}</p>}
                    </td>
                    <td className="py-2.5 px-1 font-semibold" style={p ? { color: p.color } : undefined}>{p?.name ?? "—"}</td>
                    <td className="py-2.5 px-1 text-right font-bold tabular-nums">{r.matchScore?.toFixed(2) ?? "—"}</td>
                    <td className="py-2.5 px-1 text-right tabular-nums">{r.requirementFit == null ? "—" : `${r.requirementFit.toFixed(1)}%`}</td>
                    <td className="py-2.5 px-1 text-right opacity-60 whitespace-nowrap">
                      {r.date ? new Date(r.date).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" }) : "—"}
                    </td>
                    <td className="py-2.5 px-1 text-right">
                      <Link href={`/assessment/result/${r.id}`} aria-label="View result" className="opacity-40 hover:opacity-100">
                        <ArrowRight size={14} className="inline" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
