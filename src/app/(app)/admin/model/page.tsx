import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import AdminForm from "@/components/admin/AdminForm";
import AhpMatrix from "@/components/assessment/AhpMatrix";
import DataTable, { Flash, inputClass } from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { getActiveModel } from "@/lib/questionnaire";
import { q, q1 } from "@/lib/sql";
import { pathways } from "@/data/assessment/pathways";

export const metadata: Metadata = { title: "Weights (AHP) — GrowTern" };

export default async function ModelPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireResearcher("/admin/model");
  const sp = await searchParams;
  const here = "/admin/model";
  const [model, models, lfw] = await Promise.all([
    getActiveModel(),
    q<{ model_id: number; created_at: Date; notes: string; uses_sample_data: boolean; is_active: boolean; locked_at: Date | null }>(
      "SELECT model_id, created_at, notes, uses_sample_data, is_active, locked_at FROM careerpath.vw_models ORDER BY model_id DESC",
    ),
    q<{ code: string; name: string; framework_level: number | null; framework_source: string | null }>(
      "SELECT code, name, framework_level, framework_source FROM careerpath.vw_competency_catalog ORDER BY competency_id",
    ),
  ]);
  const locked = models.some((m) => m.locked_at);
  const active = model.model;
  const run = active ? await q1<{ id: number | null }>("SELECT MAX(run_id) AS id FROM careerpath.vw_bootstrap_runs WHERE model_id = @p0", [active.model_id]) : null;
  const [boot, prof] = run?.id
    ? await Promise.all([
        q("SELECT pathway_code, code, ahp_weight, ci_low, ci_high, pathway_top_competency, top_keep_pct, resamples, seed FROM careerpath.vw_bootstrap_summary WHERE run_id = @p0 ORDER BY pathway_code, code", [run.id]),
        q1<{ n: number; mean: number; min: number }>("SELECT n, mean, min FROM careerpath.vw_bootstrap_profile_summary WHERE run_id = @p0", [run.id]),
      ])
    : [[], null];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Phase 1" title="Weights and" accent="required levels"
        description="F(i) = Σ codes → rᵢⱼ = (F(i)+1)/(F(j)+1) → Saaty value (Table 3.6) → column-normalised row averages → CR = CI/RI. No person enters pairwise judgments. The model locks itself at the first respondent submission." />
      <Flash ok={sp.ok} error={sp.error} />

      {locked ? (
        <p className="glass-card p-4 text-sm"><span className="text-emerald-600 font-semibold">Locked.</span> Data collection has started; the weights can no longer change.</p>
      ) : (
        <AdminForm action="build" returnTo={here} className="glass-card p-5 flex flex-wrap gap-3 items-end">
          <label className="flex-1 min-w-[240px]"><span className="text-xs font-semibold opacity-60">Notes</span>
            <input name="notes" className={`${inputClass} mt-1`} placeholder="e.g. final postings, window 1 Aug to 31 Aug" /></label>
          <button className="btn-primary text-sm">Build model from current postings</button>
        </AdminForm>
      )}

      {active && (
        <>
          <section>
            <h2 className="text-lg font-bold mb-3">Active model #{active.model_id}{active.uses_sample_data ? " (built from sample postings)" : ""}</h2>
            <DataTable rows={model.stats as unknown as Record<string, unknown>[]} columns={{ pathway_code: "Pathway", n_postings: "Postings", lambda_max: "λmax", ci: "CI", ri: "RI", cr: "CR",
              is_consistent: "Accepted (≤ 0.10)", below_minimum_postings: "Below 30 postings" }} />
          </section>
          <section>
            <h2 className="text-lg font-bold mb-3">Weights and required levels</h2>
            <DataTable rows={model.weights as unknown as Record<string, unknown>[]} dense columns={{ pathway_code: "Pathway", code: "Code", name: "Competency", f_score: "F(i)",
              n_listing: "Listed in", share: "Share s", ahp_weight: "AHP w", dr_weight: "Direct-rating w", ew_weight: "Equal w", weight_rank: "Rank",
              l_post: "L post", l_fw: "L fw", required_level: "R" }} />
          </section>
          <section className="space-y-4">
            <h2 className="text-lg font-bold">Pairwise comparison matrices</h2>
            {pathways.map((p) => (
              <div key={p.code} className="glass-card p-5">
                <h3 className="font-semibold mb-3" style={{ color: p.color }}>{p.name}</h3>
                <AhpMatrix color={p.color} weights={model.weights.filter((w) => w.pathway_code === p.code)}
                  cells={model.matrix.filter((c) => c.pathway_code === p.code)} stats={model.stats.find((s) => s.pathway_code === p.code)} />
              </div>
            ))}
          </section>
          <section>
            <h2 className="text-lg font-bold mb-3">Weight stability (bootstrap, Section 3.6.4)</h2>
            <AdminForm action="bootstrap" returnTo={here} className="glass-card p-5 flex flex-wrap gap-3 items-end mb-4">
              <input type="hidden" name="model_id" value={active.model_id} />
              <label><span className="text-xs font-semibold opacity-60">Resamples</span>
                <input type="number" name="resamples" defaultValue={1000} min={10} max={10000} className={`${inputClass} mt-1 w-32`} /></label>
              <label><span className="text-xs font-semibold opacity-60">Seed (any whole number, recorded)</span>
                <input type="number" name="seed" defaultValue={20261126} className={`${inputClass} mt-1 w-44`} /></label>
              <button className="btn-primary text-sm">Run bootstrap</button>
            </AdminForm>
            <DataTable rows={boot} dense columns={{ pathway_code: "Pathway", code: "Code", ahp_weight: "Weight", ci_low: "2.5th pct", ci_high: "97.5th pct",
              pathway_top_competency: "Top competency", top_keep_pct: "% resamples same top", resamples: "B", seed: "Seed" }} />
            <p className="text-xs opacity-60 mt-2">Validation profiles keeping the same top pathway: {prof?.n ?? 0} profiles, mean {prof?.mean ?? "—"}%, lowest {prof?.min ?? "—"}%.</p>
          </section>
        </>
      )}

      <section>
        <h2 className="text-lg font-bold mb-3">Framework anchors L<sub>fw</sub> (record before posting collection)</h2>
        <AdminForm action="lfw" returnTo={here} className="glass-card p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left opacity-55 border-b border-[var(--hairline)]">
              <th className="py-2 px-3">Code</th><th className="py-2 px-3">Competency</th><th className="py-2 px-3">L fw</th><th className="py-2 px-3">Source (O*NET / SFIA / NICE)</th></tr></thead>
            <tbody>
              {lfw.map((c) => (
                <tr key={c.code} className="border-b border-[var(--hairline)] last:border-0">
                  <td className="py-2 px-3">{c.code}</td><td className="py-2 px-3">{c.name}</td>
                  <td className="py-2 px-3">
                    <select name={`lfw[${c.code}]`} defaultValue={c.framework_level ?? 3} disabled={locked} className={`${inputClass} py-1 w-16`}>
                      {[2, 3, 4].map((l) => <option key={l}>{l}</option>)}
                    </select>
                  </td>
                  <td className="py-2 px-3"><input name={`src[${c.code}]`} defaultValue={c.framework_source ?? ""} disabled={locked} className={`${inputClass} py-1`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
          {!locked && <div className="p-4"><button className="btn-primary text-sm">Save framework levels</button>
            <p className="text-xs opacity-60 mt-2">Rebuild the model after changing L fw so the required levels are recomputed.</p></div>}
        </AdminForm>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">All models</h2>
        <DataTable rows={models} />
        {!locked && models.length > 1 && (
          <AdminForm action="activate" returnTo={here} className="flex gap-2 items-end mt-3">
            <select name="model_id" className={`${inputClass} w-32`}>{models.map((m) => <option key={m.model_id}>{m.model_id}</option>)}</select>
            <button className="btn-secondary text-sm">Activate selected model</button>
          </AdminForm>
        )}
      </section>
    </div>
  );
}
