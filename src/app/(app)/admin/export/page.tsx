import type { Metadata } from "next";
import { Download } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import { requireResearcher } from "@/lib/account";
import { EXPORTS } from "@/lib/exports";

export const metadata: Metadata = { title: "CSV exports — GrowTern" };

export default async function ExportPage() {
  await requireResearcher("/admin/export");
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Analysis" title="CSV exports for the" accent="statistical software"
        description="Only these views can be exported. They contain no identifier beyond the respondent UUID or the profile code." />
      <ul className="glass-card divide-y divide-[var(--hairline)]">
        {Object.entries(EXPORTS).map(([view, label]) => (
          <li key={view}>
            <a href={`/api/admin/export?view=${view}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-[var(--tint)]">
              <Download size={16} className="opacity-60" />
              <span className="flex-1">{label}</span>
              <code className="text-[11px] opacity-60">{view}</code>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
