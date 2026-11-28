import type { MatrixCell, ModelStats, ModelWeight } from "@/lib/questionnaire";

/** The posting-based AHP model of one pathway: matrix, weights, consistency check, required levels. */
export default function AhpMatrix({
  color,
  weights,
  cells,
  stats,
}: {
  color: string;
  weights: ModelWeight[];
  cells: MatrixCell[];
  stats: ModelStats | undefined;
}) {
  if (weights.length === 0) return <p className="text-sm opacity-60">The researchers have not built the weight model yet.</p>;
  const codes = [...new Set(cells.map((c) => c.col_code))];
  const cell = (r: string, c: string) => cells.find((x) => x.row_code === r && x.col_code === c);
  const byCode = Object.fromEntries(weights.map((w) => [w.code, w]));

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-sm font-semibold mb-1">1 · How often job postings ask for each competency</h3>
        <p className="text-xs opacity-55 mb-3">
          F(i) adds up the codes of the included entry-level postings: 2 = required, 1 = preferred, 0 = not listed. No person enters pairwise
          judgments: the matrix below is built from these frequencies.
        </p>
        <div className="overflow-x-auto">
          <table className="text-xs min-w-[560px] w-full">
            <thead>
              <tr className="text-left opacity-50 border-b border-[var(--hairline)]">
                <th className="py-2 px-1 font-medium">Competency</th>
                <th className="py-2 px-1 font-medium text-right">F(i)</th>
                <th className="py-2 px-1 font-medium text-right">Postings listing it</th>
                <th className="py-2 px-1 font-medium text-right">Stated level (median)</th>
                <th className="py-2 px-1 font-medium text-right">Framework level</th>
                <th className="py-2 px-1 font-medium text-right">Required level R</th>
              </tr>
            </thead>
            <tbody>
              {weights.map((w) => (
                <tr key={w.code} className="border-b border-[var(--hairline)] last:border-0">
                  <td className="py-2 px-1"><span className="opacity-50 mr-1">{w.code}</span>{w.name}</td>
                  <td className="py-2 px-1 text-right tabular-nums">{w.f_score}</td>
                  <td className="py-2 px-1 text-right tabular-nums">{w.n_listing} ({(w.share * 100).toFixed(0)}%)</td>
                  <td className="py-2 px-1 text-right tabular-nums">{w.l_post ?? "—"}</td>
                  <td className="py-2 px-1 text-right tabular-nums">{w.l_fw ?? "—"}</td>
                  <td className="py-2 px-1 text-right tabular-nums font-semibold">{w.required_level}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div>
        <h3 className="text-sm font-semibold mb-1">2 · Pairwise comparison matrix</h3>
        <p className="text-xs opacity-55 mb-3">
          Each cell compares the row competency with the column one: the ratio (F(i)+1)/(F(j)+1) is turned into a Saaty value (1 = equal, 3 =
          moderately more, 5 = strongly more, Table 3.6). Opposite cells are reciprocals. Weights are the averages of the column-normalised rows.
        </p>
        <div className="overflow-x-auto">
          <table className="text-xs min-w-[640px] w-full border-collapse">
            <thead>
              <tr>
                <th className="text-left font-medium opacity-50 p-2" />
                {codes.map((c) => <th key={c} className="font-medium opacity-60 p-2 text-center" title={byCode[c]?.name}>{c}</th>)}
                <th className="font-semibold p-2 text-right">AHP weight</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((r) => (
                <tr key={r} className="border-t border-[var(--hairline)]">
                  <th scope="row" className="text-left font-medium p-2">{byCode[r]?.name ?? r}</th>
                  {codes.map((c) => {
                    const v = cell(r, c);
                    return (
                      <td key={c} className="p-2 text-center tabular-nums" title={v ? `ratio ${v.ratio}` : undefined}
                        style={r === c ? { opacity: 0.35 } : (v?.saaty_value ?? 1) > 1 ? { color, fontWeight: 700 } : { opacity: 0.6 }}>
                        {v?.saaty_label ?? "—"}
                      </td>
                    );
                  })}
                  <td className="p-2 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <div className="w-16 h-1.5 rounded-full bg-[var(--tint)] overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${(byCode[r]?.ahp_weight ?? 0) * 100 * 2.5}%`, background: color }} />
                      </div>
                      <span className="font-bold tabular-nums w-12">{((byCode[r]?.ahp_weight ?? 0) * 100).toFixed(1)}%</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {stats && (
        <div>
          <h3 className="text-sm font-semibold mb-1">3 · Consistency check</h3>
          <p className="text-xs opacity-55 mb-3">
            The matrix is accepted when the Consistency Ratio CR = CI / RI is at most 0.10. A matrix that fails is kept and reported, never adjusted.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-xl">
            {[["Postings", String(stats.n_postings)], ["λmax", stats.lambda_max.toFixed(3)], ["CI", stats.ci.toFixed(4)], ["CR", stats.cr.toFixed(4)]].map(([l, v]) => (
              <div key={l} className="rounded-xl bg-[var(--tint)] p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">{l}</p>
                <p className="text-lg font-bold tabular-nums">{v}</p>
              </div>
            ))}
          </div>
          <p className={`text-xs mt-2 font-semibold ${stats.is_consistent ? "text-emerald-600" : "text-red-500"}`}>
            {stats.is_consistent ? "✓ Consistent (CR ≤ 0.10)" : "✗ CR above 0.10: reported as a finding"}
            {stats.below_minimum_postings ? " · fewer than 30 postings" : ""}
          </p>
        </div>
      )}
    </div>
  );
}
