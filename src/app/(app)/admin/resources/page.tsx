import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import AdminForm from "@/components/admin/AdminForm";
import DataTable, { Flash, inputClass } from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q } from "@/lib/sql";

export const metadata: Metadata = { title: "Learning resources — GrowTern" };

export default async function ResourcesPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireResearcher("/admin/resources");
  const sp = await searchParams;
  const [coverage, list] = await Promise.all([
    q("SELECT code, name, n_active, n_unchecked, meets_rule FROM careerpath.vw_resource_coverage ORDER BY competency_id"),
    q<{ resource_id: number; code: string; title: string; url: string; provider: string; resource_type: string; checked_on: Date | null; is_active: boolean }>(
      "SELECT resource_id, code, title, url, provider, resource_type, checked_on, is_active FROM careerpath.vw_resource_list ORDER BY competency_id, title",
    ),
  ]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Phase 1" title="Gap-linked" accent="learning resources"
        description="Two to three free resources per competency (Section 3.5, Step 4). Before data collection, open each link, confirm that it is open, usable by Philippine 4th-year students and fresh graduates, and free, then record the date. The list is fixed once data collection starts." />
      <Flash ok={sp.ok} error={sp.error} />
      <section>
        <h2 className="text-lg font-bold mb-3">Coverage</h2>
        <DataTable rows={coverage} columns={{ code: "Code", name: "Competency", n_active: "Active", n_unchecked: "Not yet verified", meets_rule: "2 to 3" }} />
      </section>
      <section>
        <h2 className="text-lg font-bold mb-3">Resources</h2>
        <div className="glass-card p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left opacity-55 border-b border-[var(--hairline)]">
              {["Code", "Title", "Provider", "Type", "Checked on", "Verify"].map((h) => <th key={h} className="py-2 px-3 font-medium">{h}</th>)}</tr></thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.resource_id} className="border-b border-[var(--hairline)] last:border-0">
                  <td className="py-2 px-3">{r.code}</td>
                  <td className="py-2 px-3"><a href={r.url} target="_blank" rel="noopener noreferrer" className="accent-text hover:underline">{r.title}</a></td>
                  <td className="py-2 px-3">{r.provider}</td>
                  <td className="py-2 px-3">{r.resource_type}</td>
                  <td className="py-2 px-3 whitespace-nowrap">{r.checked_on ? new Date(r.checked_on).toISOString().slice(0, 10) : "—"}{!r.is_active && " (retired)"}</td>
                  <td className="py-2 px-3">
                    <AdminForm action="resource" returnTo="/admin/resources" className="flex gap-1">
                      <input type="hidden" name="resource_id" value={r.resource_id} />
                      <input type="date" name="checked_on" defaultValue={today} className={`${inputClass} py-1 w-36 text-xs`} />
                      <select name="active" className={`${inputClass} py-1 w-24 text-xs`}><option value="1">keep</option><option value="0">retire</option></select>
                      <button className="btn-secondary text-[11px] px-2 py-1">Save</button>
                    </AdminForm>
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
