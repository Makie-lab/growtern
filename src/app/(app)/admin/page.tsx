import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, CircleAlert } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/admin/DataTable";
import { q, q1 } from "@/lib/sql";

export const metadata: Metadata = { title: "Research dashboard — GrowTern" };

export default async function AdminHome() {
  const [sample, model, posts, res, val, ready] = await Promise.all([
    q1<Record<string, number | boolean>>("SELECT * FROM careerpath.vw_sample_status"),
    q1<{ model_id: number; locked_at: Date | null; uses_sample_data: boolean }>("SELECT model_id, locked_at, uses_sample_data FROM careerpath.vw_active_model"),
    q("SELECT code, name, n_included, min_postings, target_postings, meets_minimum, meets_target, bpo_rule_ok FROM careerpath.vw_posting_counts ORDER BY pathway_id"),
    q1<{ ok: number; total: number; unchecked: number }>("SELECT ok, total, unchecked FROM careerpath.vw_resource_totals"),
    q1<{ profiles: number; experts: number; grading_rows: number }>("SELECT profiles, experts, grading_rows FROM careerpath.vw_validation_status"),
    q<{ seq: number; item: string; paper_section: string; is_met: boolean; detail: string }>("SELECT seq, item, paper_section, is_met, detail FROM careerpath.vw_collection_readiness ORDER BY seq"),
  ]);
  const met = ready.filter((r) => r.is_met).length;
  const stat = (label: string, value: React.ReactNode, note?: React.ReactNode) => (
    <div className="glass-card p-4">
      <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">{label}</p>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
      {note && <p className="text-[11px] opacity-60 mt-1">{note}</p>}
    </div>
  );

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Researchers" title="Research" accent="dashboard"
        description="Phase 1 (postings and weights), Phase 2 (respondents) and Phase 3 (validation) of the study, in the order of Chapter 3." />

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {stat("Complete responses", `${sample?.n_complete ?? 0} / 50`, sample?.meets_total ? "minimum met" : "below minimum")}
        {stat("BSIT Fresh Graduates", `${sample?.n_fresh_graduates ?? 0} / 15`, sample?.meets_fresh_floor ? "floor met" : "below floor")}
        {stat("BSIT Graduating Students", sample?.n_graduating ?? 0, `demo: ${sample?.n_demo ?? 0}`)}
        {stat("Active weight model", model ? `#${model.model_id}` : "none", model ? `${model.locked_at ? "locked" : "not locked"}${model.uses_sample_data ? " · sample postings" : ""}` : undefined)}
        {stat("Learning resources", `${res?.ok ?? 0} / ${res?.total ?? 0}`, `${res?.unchecked ?? 0} links not yet verified`)}
        {stat("Validation", `${val?.profiles ?? 0} profiles · ${val?.experts ?? 0} experts`, `${val?.grading_rows ?? 0} of 90 grading rows`)}
      </div>

      <section>
        <h2 className="text-lg font-bold mb-1">Ready for data collection? <span className={`text-xs px-2 py-0.5 rounded-full ml-1 ${met === ready.length ? "bg-emerald-500/15 text-emerald-600" : "bg-amber-500/15 text-amber-600"}`}>{met} of {ready.length} met</span></h2>
        <p className="text-sm opacity-60 mb-4">Section 3.5, Phase 1: what must be true before respondents answer.</p>
        <div className="glass-card divide-y divide-[var(--hairline)]">
          {ready.map((r) => (
            <div key={r.seq} className="flex items-start gap-3 px-5 py-3 text-sm">
              {r.is_met ? <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" /> : <CircleAlert size={18} className="text-amber-600 flex-shrink-0" />}
              <div className="flex-1">
                <p className="font-medium">{r.item} <span className="text-[11px] opacity-50">({r.paper_section})</span></p>
                <p className="text-xs opacity-60">{r.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">Job postings per pathway</h2>
        <DataTable rows={posts} columns={{ code: "Code", name: "Pathway", n_included: "Included", min_postings: "Minimum", target_postings: "Target",
          meets_minimum: "Meets minimum", meets_target: "Meets target", bpo_rule_ok: "BPO ≤ 1/3" }} />
      </section>

      <section className="glass-card p-5">
        <h2 className="font-semibold mb-3">Order of work (Chapter 3)</h2>
        <ol className="text-sm space-y-2 list-decimal pl-5">
          <li><Link className="underline" href="/admin/postings">Collect, save and code the job postings</Link> (second coder on 5 per pathway, kappa ≥ 0.61).</li>
          <li>Record the framework levels L<sub>fw</sub> and <Link className="underline" href="/admin/model">build the weight model</Link>; check CR ≤ 0.10 and run the bootstrap.</li>
          <li><Link className="underline" href="/admin/resources">Verify each learning resource</Link> and record the date checked.</li>
          <li>Remove the demo data (<code>EXEC careerpath.sp_purge_demo_data;</code>) and open data collection. The model locks itself at the first submission.</li>
          <li><Link className="underline" href="/admin/validation">Register experts, select the 30 profiles, print cards, enter the grading rows</Link>.</li>
          <li><Link className="underline" href="/admin/analysis">Review the analysis</Link> and download the <Link className="underline" href="/admin/export">CSV exports</Link>.</li>
        </ol>
      </section>
    </div>
  );
}
