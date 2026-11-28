import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/admin/DataTable";
import PrintButton from "@/components/admin/PrintButton";
import { requireResearcher } from "@/lib/account";
import { q } from "@/lib/sql";

export const metadata: Metadata = { title: "Profile cards — GrowTern" };

/** Anonymized profile cards (Questionnaire C, Section 2): code, status, grades, self-ratings and the legend only. */
export default async function CardsPage({ searchParams }: { searchParams: Promise<{ expert?: string }> }) {
  await requireResearcher("/admin/cards");
  const expert = ((await searchParams).expert ?? "").toUpperCase();
  let codes = (expert
    ? await q<{ profile_code: string }>("SELECT profile_code FROM careerpath.vw_expert_assignments WHERE expert_code = @p0", [expert])
    : await q<{ profile_code: string }>("SELECT profile_code FROM careerpath.vw_validation_profile_codes ORDER BY profile_code")).map((r) => r.profile_code);
  if (expert) codes = codes.map((c) => [Math.random(), c] as const).sort((a, b) => a[0] - b[0]).map(([, c]) => c); // random order per expert
  const scale = await q("SELECT level, meaning FROM careerpath.vw_proficiency_scale ORDER BY level");
  const cards = await Promise.all(codes.map(async (code) => ({
    code,
    grades: await q<{ respondent_status: string } & Record<string, unknown>>("SELECT * FROM careerpath.vw_profile_card_grades WHERE profile_code = @p0 ORDER BY course_no", [code]),
    ratings: await q<{ pathway: string; code: string; name: string; rating: number }>("SELECT * FROM careerpath.vw_profile_card_ratings WHERE profile_code = @p0 ORDER BY code", [code]),
  })));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Phase 3" title={expert ? `Profile cards for expert ${expert}` : "Anonymized"} accent={expert ? "(random order)" : "profile cards"}>
        <div className="mt-4 print:hidden"><PrintButton /></div>
      </PageHeader>
      {cards.filter((c) => c.grades.length).map((c) => (
        <article key={c.code} className="glass-card p-6 space-y-4 break-after-page">
          <h2 className="text-xl font-bold">Profile code: {c.code}</h2>
          <p className="text-sm"><b>Respondent status:</b> {c.grades[0].respondent_status}</p>
          <h3 className="font-semibold">A. Grades summary</h3>
          <DataTable rows={c.grades} dense columns={{ course_no: "No.", course_code: "Course", title: "Title", grade: "Grade" }} />
          <h3 className="font-semibold">B. Competency self-ratings</h3>
          <div className="text-xs space-y-1">
            {["Software Development", "Technical Support", "Systems Analysis", "Data"].map((pw) => (
              <p key={pw}><b className="inline-block w-44">{pw}</b>{c.ratings.filter((r) => r.pathway === pw).map((r) => `${r.code} ${r.name}: ${r.rating}`).join("; ")}</p>
            ))}
          </div>
          <h3 className="font-semibold">C. Legend</h3>
          <DataTable rows={scale} dense columns={{ level: "Level", meaning: "What the level means" }} />
          <p className="text-xs"><b>Grades.</b> PUP grades run from 1.00 to 3.00. 1.00 is the best grade, and 3.00 is the lowest passing grade.</p>
          <p className="text-xs"><b>Courses without a grade.</b> &ldquo;Not yet taken or in progress&rdquo; means the course is still ahead in the respondent&apos;s program or is
            being taken this semester. It is not a weakness and should not lower your rating. &ldquo;Did not pass or not taken&rdquo; means the respondent took the course
            and did not pass it, or did not take it and will not take it. The card does not say which. Treat it as missing evidence: it should neither raise nor
            lower your rating.</p>
        </article>
      ))}
      {codes.length === 0 && <p className="text-sm opacity-60">No validation profiles selected yet.</p>}
    </div>
  );
}
