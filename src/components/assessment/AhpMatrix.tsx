import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { CR_LIMIT, RANDOM_INDEX } from "@/lib/study/ahp";
import { fmtSaaty, fmtWeight } from "@/lib/study/format";
import type { Pathway } from "@/data/study/pathways";
import type { ModelPathway, StudyModel } from "@/data/study/model";

const dash = (v: number | null | undefined, digits = 0) => (v === null || v === undefined ? "–" : digits ? v.toFixed(digits) : String(v));

/**
 * The stored weight model of one pathway (Chapter 3, Sections 3.6.1 to 3.6.5): posting
 * frequency scores, the pairwise matrix built from them, the AHP weights, the consistency
 * check and the required levels. Nothing here is typed in by hand.
 */
export default function AhpMatrix({ pathway, model, kind }: { pathway: Pathway; model: ModelPathway; kind: StudyModel["kind"] }) {
  const { color } = pathway;
  const rows = pathway.competencies.map((c, i) => ({ ...c, m: model.competencies[i] }));
  const n = rows.length;
  const ri = RANDOM_INDEX[n];
  const passes = model.cr <= CR_LIMIT + 1e-12;

  return (
    <div className="space-y-7">
      {kind === "provisional" && (
        <p className="text-xs rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 leading-relaxed">
          <strong>Provisional pilot model.</strong> The job postings are not coded yet, so every entry of the matrix is 1, every weight is 1/{n}, CR = 0, and every
          required level is 3. The study&apos;s model replaces it before the main data collection.
        </p>
      )}
      {kind === "placeholder" && (
        <p className="text-xs rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 leading-relaxed">
          <strong>Placeholder model.</strong> These numbers come from made-up job postings (docs/placeholder), to show how the method works. The
          study&apos;s model, built from the coded Philippine job postings, replaces it before the main data collection.
        </p>
      )}

      <div>
        <h3 className="text-sm font-semibold mb-1">1 · Posting frequency scores</h3>
        <p className="text-xs opacity-55 mb-3">
          Each qualifying entry-level job posting is coded 2 (required), 1 (preferred) or 0 (not listed) for every competency. F(i) is the sum of the codes
          {model.postings ? ` over ${model.postings} postings` : ""}. The required level R comes from the levels stated in the postings (L<sub>post</sub>) and the
          framework level (L<sub>fw</sub>).
        </p>
        <div className="overflow-x-auto">
          <table className="text-xs min-w-[680px] w-full border-collapse">
            <thead>
              <tr className="text-left opacity-60">
                <th className="font-medium p-2">Competency</th>
                <th className="font-medium p-2 text-right">Listed in</th>
                <th className="font-medium p-2 text-right">F(i)</th>
                <th className="font-medium p-2 text-right">
                  L<sub>post</sub>
                </th>
                <th className="font-medium p-2 text-right">
                  L<sub>fw</sub>
                </th>
                <th className="font-medium p-2 text-right">Required R</th>
                <th className="font-semibold p-2 text-right">AHP weight</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.code} className="border-t border-[var(--hairline)]">
                  <th scope="row" className="text-left font-medium p-2">
                    <span className="opacity-50 mr-1">{r.code}</span> {r.name}
                  </th>
                  <td className="p-2 text-right tabular-nums">{dash(r.m.listings)}</td>
                  <td className="p-2 text-right tabular-nums">{dash(r.m.F)}</td>
                  <td className="p-2 text-right tabular-nums">{dash(r.m.Lpost)}</td>
                  <td className="p-2 text-right tabular-nums">{dash(r.m.Lfw)}</td>
                  <td className="p-2 text-right tabular-nums font-semibold">{r.m.requiredLevel}</td>
                  <td className="p-2 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${r.m.weight * 100}%`, background: color }} />
                      </div>
                      <span className="font-bold tabular-nums w-12">{fmtWeight(r.m.weight)}</span>
                    </div>
                    {r.m.weightInterval && (
                      <p className="text-[10px] opacity-50 tabular-nums">
                        95% {fmtWeight(r.m.weightInterval[0])} to {fmtWeight(r.m.weightInterval[1])}
                      </p>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-1">2 · Pairwise comparison matrix</h3>
        <p className="text-xs opacity-55 mb-3">
          Each entry compares two competencies by the ratio (F(i) + 1) / (F(j) + 1), converted to Saaty&apos;s 1 to 9 scale with Table 3.6. Opposite entries are
          reciprocals. The weights are the row averages of the column-normalized matrix.
        </p>
        <div className="overflow-x-auto">
          <table className="text-xs min-w-[560px] w-full border-collapse">
            <thead>
              <tr>
                <th className="p-2" />
                {rows.map((r) => (
                  <th key={r.code} className="font-medium opacity-60 p-2 text-center" title={r.name}>
                    {r.code}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.code} className="border-t border-[var(--hairline)]">
                  <th scope="row" className="text-left font-medium p-2" title={r.name}>
                    {r.code}
                  </th>
                  {model.matrix[i].map((v, j) => (
                    <td key={j} className="p-2 text-center tabular-nums" style={i === j ? { opacity: 0.35 } : v > 1 ? { color, fontWeight: 700 } : { opacity: 0.65 }}>
                      {fmtSaaty(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-1">3 · Consistency check</h3>
        <p className="text-xs opacity-55 mb-3">
          CI = (λ<sub>max</sub> − n) / (n − 1) and CR = CI / RI, with RI = {ri} for n = {n}. A matrix passes when CR ≤ 0.10.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
          {(
            [
              ["lambda", <>λ<sub>max</sub></>, model.lambdaMax.toFixed(3)],
              ["ci", "CI", model.ci.toFixed(3)],
              ["ri", "RI", ri.toFixed(2)],
              ["cr", "CR", model.cr.toFixed(3)],
            ] as const
          ).map(([key, label, value]) => (
            <div key={key} className="rounded-xl bg-[var(--tint)] p-3">
              <p className="text-[11px] font-semibold tracking-wider opacity-50">{label}</p>
              <p className="text-lg font-bold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
        <p className={`text-xs mt-2 font-semibold flex items-center gap-1.5 ${passes ? "text-emerald-600" : "text-amber-700"}`}>
          {passes ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
          {passes ? "Consistent (CR ≤ 0.10)" : "CR is above 0.10. As the paper states, the matrix is kept and its CR is reported."}
        </p>
        {model.sameTopShare !== null && model.sameTopShare !== undefined && (
          <p className="text-xs opacity-60 mt-1">
            Bootstrap check: the same competency had the largest weight in {(model.sameTopShare * 100).toFixed(1)}% of the resamples.
          </p>
        )}
      </div>
    </div>
  );
}
