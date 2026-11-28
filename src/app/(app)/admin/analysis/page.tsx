import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q, q1 } from "@/lib/sql";

export const metadata: Metadata = { title: "Analysis — GrowTern" };

const f = (v: unknown, d = 3) => (v === null || v === undefined ? "—" : Number(v).toFixed(d));

export default async function AnalysisPage() {
  await requireResearcher("/admin/analysis");
  const [acc, fr, sus, kw, kappa, posthoc, byGroup, icc, profiles, item11, rf, gw, rw] = await Promise.all([
    q1<Record<string, number | string | boolean | null>>("SELECT * FROM careerpath.vw_accuracy_summary"),
    q1<Record<string, number | boolean | null>>("SELECT * FROM careerpath.vw_friedman"),
    q<Record<string, unknown>>("SELECT * FROM careerpath.vw_sus_summary ORDER BY grp"),
    q1<{ median_w: number | null; n: number }>("SELECT median_w, n FROM careerpath.vw_expert_kendall_w_median"),
    q1<{ kappa: number | null }>("SELECT kappa FROM careerpath.vw_top1_kappa"),
    q("SELECT * FROM careerpath.vw_posthoc_wilcoxon"),
    q("SELECT * FROM careerpath.vw_accuracy_by_group ORDER BY respondent_status"),
    q("SELECT * FROM careerpath.vw_expert_icc ORDER BY pathway"),
    q("SELECT profile_code, respondent_status, expert_means, expert_ranks, ahp_ranks, rho_ahp, rho_dr, rho_ew, top1_credit FROM careerpath.vw_profile_agreement ORDER BY profile_code"),
    q("SELECT * FROM careerpath.vw_item11_summary ORDER BY response"),
    q("SELECT * FROM careerpath.vw_requirement_fit_summary"),
    q("SELECT * FROM careerpath.vw_grade_weight_sensitivity"),
    q("SELECT * FROM careerpath.vw_realworld_check"),
  ]);
  const p = acc?.wilcoxon_p === null || acc?.wilcoxon_p === undefined ? null : Number(acc.wilcoxon_p);
  const ho1 = p === null ? "—" : p < 0.05 ? (Number(acc!.median_rho_ahp) > 0 ? "Reject Ho1 (agreement)" : "Reject Ho1 (disagreement)") : "Fail to reject Ho1";
  const susRows = sus.map((s) => {
    const wil = s.test_to_report === "Wilcoxon signed-rank";
    const pv = Number(wil ? s.wilcoxon_p_one_tailed : s.p_one_tailed);
    return { ...s, decision: pv < 0.05 && Number(s.mean) > 68 ? "Reject Ho3" : "Fail to reject Ho3" };
  });
  const stat = (label: string, value: React.ReactNode, note?: React.ReactNode) => (
    <div className="glass-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {note && <p className="text-[11px] opacity-60 mt-1">{note}</p>}
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Analysis" title="Problems 3 and 4," accent="Ho1 to Ho3"
        description={<>Computed inside the Microsoft SQL database by the analysis views from the stored data, including the Shapiro-Wilk test and the ICC
          confidence intervals. Confirm them in the statistical software with the <Link href="/admin/export" className="underline">CSV exports</Link>. All tests are pooled across the two groups.</>} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Problem 3 / Ho1: accuracy of the AHP-weighted ranking</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stat("Profiles", `${acc?.n_profiles ?? 0} / 30`)}
          {stat("Median ρ (pass mark 0.50)", f(acc?.median_rho_ahp), acc?.rank_pass_mark_met ? "met" : "not met")}
          {stat("Top-1 agreement (pass mark 50%)", `${f(acc?.top1_agreement_pct, 1)}%`, acc?.top1_pass_mark_met ? "met" : "not met")}
          {stat("Level of accuracy", String(acc?.accuracy_level ?? "—"))}
        </div>
        <DataTable rows={[{ mean: f(acc?.mean_rho_ahp), z: f(acc?.wilcoxon_z), p: f(acc?.wilcoxon_p, 4), r: f(acc?.effect_r), dec: ho1, k: f(kappa?.kappa),
          ue: acc?.n_undefined_expert, ua: acc?.n_undefined_ahp }]}
          columns={{ mean: "Mean ρ", z: "Wilcoxon z (Pratt)", p: "p (two-tailed)", r: "Effect r = Z/√N", dec: "Decision (α = .05)", k: "Cohen's κ top-1",
            ue: "ρ undefined (experts)", ua: "ρ undefined (AHP)" }} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Problem 3.2 / Ho2: AHP vs direct-rating vs equal-weight</h2>
        {fr ? (
          <DataTable rows={[{ n: fr.n_profiles, r1: fr.rank_sum_ahp, r2: fr.rank_sum_dr, r3: fr.rank_sum_ew, q: f(fr.q), w: f(fr.kendall_w), p: f(fr.p_value, 4),
            dec: fr.rejects_ho2 ? "Reject Ho2" : "Fail to reject Ho2" }]}
            columns={{ n: "N", r1: "Rank sum AHP", r2: "Rank sum DR", r3: "Rank sum EW", q: "Friedman Q (tie-corrected)", w: "Kendall's W", p: "p (df = 2)", dec: "Decision" }} />
        ) : <p className="text-sm opacity-60">No validation profiles with expert ratings yet.</p>}
        <h3 className="text-sm font-semibold">Post-hoc Wilcoxon signed-rank tests (Bonferroni α = 0.0167; AHP vs EW is planned)</h3>
        <DataTable rows={posthoc} />
        <p className="text-xs opacity-60">AHP and direct-rating give the same top pathway in {String(acc?.n_ahp_dr_same_top ?? 0)} profiles and the same full ranking in {String(acc?.n_ahp_dr_same_ranking ?? 0)} profiles.</p>
        <h3 className="text-sm font-semibold">Accuracy by group (descriptive only, no group test)</h3>
        <DataTable rows={byGroup} />
        <h3 className="text-sm font-semibold">Input baselines (descriptive, Section 3.6.7)</h3>
        <DataTable rows={[{ full: f(acc?.median_rho_ahp), self: f(acc?.median_rho_self_only), grade: f(acc?.median_rho_grades_first) }]}
          columns={{ full: "Median ρ, full method", self: "Self-ratings only", grade: "Grades first" }} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Agreement among the experts</h2>
        <DataTable rows={icc} columns={{ pathway: "Pathway", n_profiles: "Profiles", raters_per_profile: "Raters", icc_1k: "ICC(1,k)", icc_ci_low: "95% CI low", icc_ci_high: "95% CI high", f_value: "F" }} />
        <p className="text-xs opacity-60">Median Kendall&apos;s W of the three experts within a profile: {f(kw?.median_w)} ({kw?.n ?? 0} profiles).</p>
        <h3 className="text-sm font-semibold">Per-profile correlations</h3>
        <DataTable rows={profiles} dense />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Problem 4 / Ho3: usability (SUS vs 68)</h2>
        <DataTable rows={susRows} dense columns={{ grp: "Group", n: "N", mean: "Mean SUS", sd: "SD", ci_low: "95% CI low", ci_high: "95% CI high", shapiro_w: "Shapiro-Wilk W",
          shapiro_p: "Shapiro-Wilk p", test_to_report: "Test to report", t_vs_68: "t", p_one_tailed: "p (one-tailed)", cohen_d: "Cohen's d",
          wilcoxon_z: "Wilcoxon z", wilcoxon_p_one_tailed: "Wilcoxon p (one-tailed)", decision: "Decision (pooled row)" }} />
        <p className="text-xs opacity-60">Only the pooled row is the hypothesis test; group rows are descriptive. When Shapiro-Wilk p &lt; 0.05 the scores are not treated as normal
          and the decision uses the one-sample Wilcoxon signed-rank test (Section 3.6.11).</p>
        <h3 className="text-sm font-semibold">Problem 4.2: &ldquo;The results told me what to do next.&rdquo;</h3>
        <DataTable rows={item11} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">Other descriptive results</h2>
        <h3 className="text-sm font-semibold">Requirement fit scores</h3><DataTable rows={rf} />
        <h3 className="text-sm font-semibold">Grade-weight check (grade given 30% / 70% instead of 50%)</h3><DataTable rows={gw} />
        <h3 className="text-sm font-semibold">Real-world check (BSIT Fresh Graduates working in one of the four pathways)</h3><DataTable rows={rw} />
      </section>
    </div>
  );
}
