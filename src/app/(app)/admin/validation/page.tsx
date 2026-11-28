import type { Metadata } from "next";
import Link from "next/link";
import crypto from "node:crypto";
import PageHeader from "@/components/PageHeader";
import AdminForm from "@/components/admin/AdminForm";
import DataTable, { Flash, inputClass } from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q, q1 } from "@/lib/sql";

export const metadata: Metadata = { title: "Validation — GrowTern" };

function ExpertFields() {
  return (
    <>
      <div className="grid sm:grid-cols-4 gap-3">
        <label><span className="text-xs font-semibold opacity-60">Expert code</span>
          <input name="code" placeholder="E1" required pattern="E[1-9][0-9]?" className={`${inputClass} mt-1`} /></label>
        <label><span className="text-xs font-semibold opacity-60">Years of experience</span>
          <select name="band" className={`${inputClass} mt-1`}><option>3-5</option><option>6-10</option><option value="10+">More than 10</option></select></label>
        <label><span className="text-xs font-semibold opacity-60">Current pathway</span>
          <select name="pathway" className={`${inputClass} mt-1`}><option>SD</option><option>TS</option><option>SA</option><option>DA</option></select></label>
        <label><span className="text-xs font-semibold opacity-60">Job title or role</span>
          <input name="title" required className={`${inputClass} mt-1`} /></label>
      </div>
      {[["bsit", "Holds a BSIT degree"], ["conflict", "Has a conflict of interest (research team, relative, close friend, classmate, colleague of a respondent)"],
        ["consent", "Signed the consent"], ["confidentiality", "Signed the confidentiality undertaking"]].map(([n, l]) => (
        <label key={n} className="flex items-start gap-2 text-xs"><input type="checkbox" name={n} className="mt-0.5 accent-[var(--accent)]" /> {l}</label>
      ))}
    </>
  );
}

export default async function ValidationPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requireResearcher("/admin/validation");
  const sp = await searchParams;
  const here = "/admin/validation";
  const [experts, sel, pool, assign, blocks, codes, rows] = await Promise.all([
    q<{ expert_code: string; pathway: string; experience_band: string; job_title: string; status: string; replaces_expert: string | null }>(
      "SELECT expert_code, pathway, experience_band, job_title, status, replaces_expert FROM careerpath.vw_expert_list ORDER BY expert_no"),
    q1<{ selection_id: number; seed: number; panel_size: number; code_draws: number; selected_at: Date }>("SELECT * FROM careerpath.vw_latest_selection"),
    q1<{ g: number; f: number; demo: number }>("SELECT g, f, demo FROM careerpath.vw_validation_pool_counts"),
    q<{ is_rated: boolean }>("SELECT is_rated FROM careerpath.vw_expert_assignments"),
    q("SELECT * FROM careerpath.vw_block_plan ORDER BY block_no"),
    q<{ profile_code: string }>("SELECT profile_code FROM careerpath.vw_validation_profile_codes ORDER BY profile_code"),
    q("SELECT * FROM careerpath.vw_grading_rows ORDER BY profile_code, expert_code"),
  ]);
  const active = experts.filter((e) => e.status === "active");
  const done = assign.filter((a) => a.is_rated).length;

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Phase 3" title="Validation" accent="(Questionnaires B and C)"
        description="Field experts give blind readiness ratings on anonymized profile cards. Their ratings are compared with the system's ranking (Ho1, Ho2)." />
      <Flash ok={sp.ok} error={sp.error} />

      <section className="space-y-3">
        <h2 className="text-lg font-bold">1. Field experts (screening, Questionnaire B Section 1)</h2>
        <DataTable rows={experts} columns={{ expert_code: "Code", pathway: "Pathway", experience_band: "Experience", job_title: "Role", status: "Status", replaces_expert: "Replaces" }} />
        <details className="glass-card p-5"><summary className="font-semibold text-sm cursor-pointer">Register an expert</summary>
          <AdminForm action="expert" returnTo={here} className="space-y-3 mt-4"><ExpertFields /><button className="btn-primary text-sm">Register expert</button></AdminForm>
        </details>
        <details className="glass-card p-5"><summary className="font-semibold text-sm cursor-pointer">Replace an expert who dropped out</summary>
          <AdminForm action="replace" returnTo={here} className="space-y-3 mt-4">
            <label className="block max-w-xs"><span className="text-xs font-semibold opacity-60">Expert who withdrew</span>
              <select name="old" className={`${inputClass} mt-1`}>{experts.map((e) => <option key={e.expert_code}>{e.expert_code}</option>)}</select></label>
            <ExpertFields /><button className="btn-primary text-sm">Register replacement</button>
          </AdminForm>
        </details>
      </section>

      <section className="glass-card p-5 space-y-4">
        <h2 className="text-lg font-bold">2. Select the 30 profiles (Questionnaire C Section 1)</h2>
        <p className="text-sm opacity-75">Eligible pool (expert-review consent and complete Parts I to V): <b>{pool?.g ?? 0}</b> BSIT Graduating Students and <b>{pool?.f ?? 0}</b> BSIT
          Fresh Graduates{pool?.demo ? ` (+ ${pool.demo} demo)` : ""}. At least 10 per group and 30 in total are needed. The gap is never filled with invented profiles.</p>
        {sel && <p className="text-xs opacity-60">Current selection #{sel.selection_id}: seed {sel.seed}, panel of {sel.panel_size}, code order drawn {sel.code_draws} time(s), at {new Date(sel.selected_at).toISOString().slice(0, 16).replace("T", " ")} UTC.</p>}
        <AdminForm action="select" returnTo={here} className="flex flex-wrap gap-3 items-end">
          <label><span className="text-xs font-semibold opacity-60">Random seed (record it)</span>
            <input type="number" name="seed" defaultValue={crypto.randomInt(10_000_000, 99_999_999)} className={`${inputClass} mt-1 w-40`} /></label>
          <label><span className="text-xs font-semibold opacity-60">Panel size</span>
            <select name="panel" defaultValue="6" className={`${inputClass} mt-1 w-24`}>{[5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label className="flex items-center gap-2 text-xs pb-2"><input type="checkbox" name="demo" defaultChecked={Boolean(pool?.demo)} className="accent-[var(--accent)]" /> Use demo profiles</label>
          <button className="btn-primary text-sm">Select profiles</button>
        </AdminForm>
        <AdminForm action="blocks" returnTo={here} className="flex flex-wrap gap-3 items-end">
          <label><span className="text-xs font-semibold opacity-60">Rebuild block plan for panel size</span>
            <select name="panel" className={`${inputClass} mt-1 w-24`}>{[5, 6, 7, 8].map((n) => <option key={n}>{n}</option>)}</select></label>
          <button className="btn-secondary text-sm">Rebuild blocks</button>
        </AdminForm>
      </section>

      <section>
        <h2 className="text-lg font-bold mb-3">3. Block plan</h2>
        <DataTable rows={blocks} columns={{ block_no: "Block", n_profiles: "Profiles", n_graduating: "Graduating", n_fresh: "Fresh grad", profiles: "Codes", experts: "Rated by" }} />
        <div className="flex flex-wrap gap-2 mt-3">
          <Link href="/admin/cards" target="_blank" className="btn-secondary text-xs">Print all profile cards</Link>
          {active.map((e) => <Link key={e.expert_code} href={`/admin/cards?expert=${e.expert_code}`} target="_blank" className="btn-secondary text-xs">Card set {e.expert_code}</Link>)}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-bold">4. Enter a grading row (Expert Profile Grading Form)</h2>
        <AdminForm action="rating" returnTo={here} className="glass-card p-5 flex flex-wrap gap-3 items-end">
          <label><span className="text-xs font-semibold opacity-60">Expert</span>
            <select name="expert" className={`${inputClass} mt-1 w-24`}>{active.map((e) => <option key={e.expert_code}>{e.expert_code}</option>)}</select></label>
          <label><span className="text-xs font-semibold opacity-60">Profile</span>
            <select name="profile" className={`${inputClass} mt-1 w-24`}>{codes.map((c) => <option key={c.profile_code}>{c.profile_code}</option>)}</select></label>
          {[["sd", "Software Dev."], ["ts", "Technical Support"], ["sa", "Systems Analysis"], ["da", "Data"]].map(([k, l]) => (
            <label key={k}><span className="text-xs font-semibold opacity-60">{l}</span>
              <select name={k} className={`${inputClass} mt-1 w-20`}>{[1, 2, 3, 4, 5].map((v) => <option key={v}>{v}</option>)}</select></label>
          ))}
          <button className="btn-primary text-sm">Save row</button>
        </AdminForm>
        <p className="text-sm">{done} of {assign.length} assigned profile ratings returned.</p>
        <DataTable rows={rows} />
      </section>
    </div>
  );
}
