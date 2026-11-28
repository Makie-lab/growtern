import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q } from "@/lib/sql";

export const metadata: Metadata = { title: "Respondents — GrowTern" };

export default async function RespondentsPage() {
  await requireResearcher("/admin/respondents");
  const [freq, others, status, grad, job, flags, rows] = await Promise.all([
    q<Record<string, unknown> & { item_type: string }>("SELECT * FROM careerpath.vw_survey_frequency ORDER BY item_type, seq"),
    q("SELECT * FROM careerpath.vw_survey_others ORDER BY item_type"),
    q("SELECT * FROM careerpath.vw_profile_status ORDER BY status"),
    q("SELECT * FROM careerpath.vw_profile_graduation ORDER BY status, [year], [month]"),
    q("SELECT * FROM careerpath.vw_profile_job ORDER BY n DESC"),
    q("SELECT uuid, respondent_status, rating_used FROM careerpath.vw_straightline_flags"),
    q("SELECT * FROM careerpath.vw_respondent_list ORDER BY respondent_status, uuid"),
  ]);
  const cols = { item_code: "Code", short_form: "Item", frequency: "f", percent: "%", item_rank: "Rank", pct_graduating: "% Graduating", pct_fresh: "% Fresh grad" };

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Phase 2" title="Respondents and" accent="Problems 1 and 2"
        description="Respondents are listed by the first characters of their UUID only. Account details are kept in a separate table." />
      <section>
        <h2 className="text-lg font-bold mb-3">Problem 1. Challenges (frequency, percentage, rank)</h2>
        <DataTable rows={freq.filter((r) => r.item_type === "challenge")} columns={cols} />
      </section>
      <section>
        <h2 className="text-lg font-bold mb-3">Problem 2. Strategies</h2>
        <DataTable rows={freq.filter((r) => r.item_type === "strategy")} columns={cols} />
        <p className="text-xs opacity-60 mt-2">Respondents may check more than one item, so the percentages do not add up to 100%.</p>
        <h3 className="text-sm font-semibold mt-5 mb-2">&ldquo;Others&rdquo; answers</h3>
        <DataTable rows={others} />
      </section>
      <section className="grid lg:grid-cols-3 gap-4">
        <div><h2 className="text-sm font-semibold mb-2">Respondent status (Part I)</h2><DataTable rows={status} /></div>
        <div><h2 className="text-sm font-semibold mb-2">Graduation date</h2><DataTable rows={grad} /></div>
        <div><h2 className="text-sm font-semibold mb-2">Current job pathway (fresh graduates, optional)</h2><DataTable rows={job} /></div>
      </section>
      <section>
        <h2 className="text-lg font-bold mb-3">Straight-line responses (same rating on all 22 items, kept and reported)</h2>
        <DataTable rows={flags} empty="None." />
      </section>
      <section>
        <h2 className="text-lg font-bold mb-3">Progress of every respondent</h2>
        <DataTable rows={rows} dense />
      </section>
    </div>
  );
}
