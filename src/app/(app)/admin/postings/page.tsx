import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AdminForm from "@/components/admin/AdminForm";
import DataTable, { Flash, inputClass } from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q, q1 } from "@/lib/sql";

export const metadata: Metadata = { title: "Job postings — GrowTern" };

export default async function PostingsPage({ searchParams }: { searchParams: Promise<{ p?: string; ok?: string; error?: string }> }) {
  await requireResearcher("/admin/postings");
  const sp = await searchParams;
  const pathway = ["SD", "TS", "SA", "DA"].includes(sp.p ?? "") ? sp.p! : "SD";
  const here = `/admin/postings?p=${pathway}`;
  const [agreement, levels, listCheck, extra, list] = await Promise.all([
    q("SELECT * FROM careerpath.vw_coder_agreement ORDER BY scope"),
    q1<{ n_pairs: number; percent_agreement: number }>("SELECT * FROM careerpath.vw_level_agreement"),
    q("SELECT * FROM careerpath.vw_competency_list_check ORDER BY pathway, competency_code"),
    q("SELECT * FROM careerpath.vw_extra_skill_review ORDER BY pathway, share DESC"),
    q<{ posting_id: number; posting_ref: string; portal: string; title: string; entry_rule: string; access_date: Date; status: string; is_sample: boolean; is_bpo: boolean; codes: string }>(
      "SELECT posting_id, posting_ref, portal, title, entry_rule, access_date, status, is_sample, is_bpo, codes FROM careerpath.vw_posting_list WHERE pathway_code = @p0 ORDER BY posting_ref",
      [pathway],
    ),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Phase 1" title="Job" accent="postings"
        description="Saved Philippine entry-level postings, coded 2 (required), 1 (preferred) or 0 (not listed) per competency (Section 3.5, Step 1)." />
      <Flash ok={sp.ok} error={sp.error} />

      <div className="grid md:grid-cols-2 gap-4">
        <AdminForm action="import_postings" returnTo={here} upload>
          <h2 className="font-semibold">1. Import postings (CSV)</h2>
          <p className="text-xs opacity-60">Columns: posting_ref, pathway, portal, title, title_keyword, entry_rule (fresh_graduate | max_2_years | entry_title), employer,
            city, access_date, posting_date, saved_file, is_bpo. Template: <code>docs/templates/postings.csv</code></p>
          <input type="file" name="file" accept=".csv" required className="text-xs" />
          <button className="btn-primary text-sm">Import postings</button>
        </AdminForm>
        <AdminForm action="import_codes" returnTo={here} upload>
          <h2 className="font-semibold">2. Import codes (CSV)</h2>
          <p className="text-xs opacity-60">Columns: posting_ref, coder (primary | second), competency (e.g. SD1), code (2/1/0), level (2–5 or blank), phrase.
            Template: <code>docs/templates/posting_codes.csv</code></p>
          <input type="file" name="file" accept=".csv" required className="text-xs" />
          <button className="btn-primary text-sm">Import codes</button>
        </AdminForm>
      </div>

      <section>
        <h2 className="text-lg font-bold mb-3">Inter-coder agreement (minimum kappa 0.61)</h2>
        <DataTable rows={agreement} columns={{ scope: "Scope", n_pairs: "Code pairs", percent_agreement: "% agreement", kappa: "Cohen's kappa",
          weighted_kappa: "Linear weighted kappa", meets_minimum: "≥ 0.61" }} />
        <p className="text-xs opacity-60 mt-2">Stated levels: {levels?.n_pairs ?? 0} pairs listed by both coders, {levels?.percent_agreement ?? "—"}% same level.</p>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">Competency-list check</h2>
        <DataTable rows={listCheck} columns={{ competency_code: "Competency", pathway: "Pathway", n_postings: "Postings", n_listing: "Postings listing it",
          share: "Share", decision_hint: "Rule (Section 3.5)" }} />
        <h3 className="text-sm font-semibold mt-5 mb-2">Outside skills in at least 25% of a pathway&apos;s postings</h3>
        <DataTable rows={extra} />
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">Postings</h2>
        <div className="flex gap-2 mb-3">
          {["SD", "TS", "SA", "DA"].map((c) => (
            <Link key={c} href={`/admin/postings?p=${c}`} className={`chip ${c === pathway ? "chip--active" : ""}`}>{c}</Link>
          ))}
        </div>
        <div className="glass-card p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-left opacity-55 border-b border-[var(--hairline)]">
                {["Ref", "Portal", "Title", "Rule", "Accessed", "Codes (primary coder)", "Status", ""].map((h) => <th key={h} className="py-2 px-3 font-medium">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.posting_id} className="border-b border-[var(--hairline)] last:border-0 align-top">
                  <td className="py-2 px-3 whitespace-nowrap">{r.posting_ref}{r.is_sample && <span className="ml-1 px-1.5 rounded-full bg-amber-500/15 text-amber-600 text-[10px]">sample</span>}</td>
                  <td className="py-2 px-3">{r.portal}</td>
                  <td className="py-2 px-3">{r.title}{r.is_bpo && <span className="ml-1 px-1.5 rounded-full bg-[var(--tint)] text-[10px]">BPO</span>}</td>
                  <td className="py-2 px-3">{r.entry_rule}</td>
                  <td className="py-2 px-3 whitespace-nowrap">{new Date(r.access_date).toISOString().slice(0, 10)}</td>
                  <td className="py-2 px-3 font-mono text-[10px]">{r.codes}</td>
                  <td className="py-2 px-3">{r.status}</td>
                  <td className="py-2 px-3">
                    {r.status === "included" && (
                      <AdminForm action="exclude" returnTo={here} className="flex gap-1">
                        <input type="hidden" name="posting_id" value={r.posting_id} />
                        <input name="reason" placeholder="reason" required className={`${inputClass} py-1 w-28 text-xs`} />
                        <button className="btn-secondary text-[11px] px-2 py-1">Exclude</button>
                      </AdminForm>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
