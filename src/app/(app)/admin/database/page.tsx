import type { Metadata } from "next";
import Link from "next/link";
import fs from "node:fs";
import path from "node:path";
import { FileText } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import DataTable from "@/components/admin/DataTable";
import { requireResearcher } from "@/lib/account";
import { q, q1 } from "@/lib/sql";

export const metadata: Metadata = { title: "Database — GrowTern" };

const TABS = {
  overview: "Overview",
  constraints: "Constraints",
  relationships: "Relationships & ERD (LMR)",
  dictionary: "Data dictionary (DDR)",
  procedures: "Stored procedures & functions",
  views: "Views",
  triggers: "Triggers",
  security: "Security",
} as const;
type Tab = keyof typeof TABS;
const TYPES = ["PRIMARY KEY", "FOREIGN KEY", "UNIQUE", "UNIQUE (filtered)", "DEFAULT", "CHECK"];
const DOCS: [string, string][] = [["LMR.pdf", "Logical Model Report (PDF)"], ["DDR.pdf", "Data Dictionary Report (PDF)"], ["Stored_Procedures.pdf", "Stored procedure explanations (PDF)"]];
const ERDS: [string, string][] = [["erd_overview.svg", "Overview (all tables)"], ["erd_reference.svg", "Reference data"], ["erd_phase1.svg", "Phase 1: job postings and the weight model"],
  ["erd_phase2.svg", "Phase 2: respondents (Questionnaire A)"], ["erd_phase3.svg", "Phase 3: validation (Questionnaires B and C)"]];

async function Source({ name }: { name: string }) {
  const row = await q1<{ object_name: string; object_type: string; source_code: string }>(
    "SELECT object_name, object_type, source_code FROM careerpath.vw_dd_source WHERE object_name = @p0", [name]);
  if (!row) return null;
  return (
    <div className="glass-card p-5 mb-4">
      <h3 className="font-semibold mb-2">{row.object_name} <span className="text-[11px] px-2 py-0.5 rounded-full bg-[var(--tint)] ml-1">{row.object_type.replace(/_/g, " ")}</span></h3>
      <pre className="text-[11px] leading-relaxed overflow-auto max-h-[520px] bg-[var(--tint)] rounded-xl p-4">{row.source_code}</pre>
    </div>
  );
}

export default async function DatabasePage({ searchParams }: { searchParams: Promise<{ tab?: string; type?: string; table?: string; name?: string }> }) {
  await requireResearcher("/admin/database");
  const sp = await searchParams;
  const tab: Tab = sp.tab && sp.tab in TABS ? (sp.tab as Tab) : "overview";
  const link = (t: Tab, extra = "") => `/admin/database?tab=${t}${extra}`;

  let body: React.ReactNode = null;
  if (tab === "overview") {
    const [sum, sec] = await Promise.all([
      q<{ object_type: string; n: number }>("SELECT object_type, n FROM careerpath.vw_dd_summary ORDER BY seq"),
      q1<{ engine_edition: string; engine_version: string; tde_encrypted_at_rest: boolean }>("SELECT engine_edition, engine_version, tde_encrypted_at_rest FROM careerpath.vw_security_status"),
    ]);
    const docsDir = path.join(process.cwd(), "public/docs");
    body = (
      <div className="space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {sum.map((s) => (
            <div key={s.object_type} className="glass-card p-4">
              <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50">{s.object_type}</p>
              <p className="text-2xl font-bold tabular-nums">{s.n}</p>
            </div>
          ))}
        </div>
        <section>
          <h2 className="text-lg font-bold mb-3">Where each rubric criterion is shown</h2>
          <DataTable rows={[
            { c: "Use of constraints (PK, FK, UNIQUE, DEFAULT, CHECK)", w: "15%", where: "Constraints tab; every constraint is named pk_, fk_, uq_, df_, chk_" },
            { c: "Table relationships and structure", w: "20%", where: "Relationships & ERD tab (one-to-one, one-to-many, many-to-many, ternary, recursive)" },
            { c: "Systems functionality", w: "15%", where: "Assessment, results, career path and the researcher pages in the menu" },
            { c: "Maximize stored procedures and views", w: "20%", where: "Stored procedures and Views tabs; the web app may only EXECUTE procedures and SELECT views (Security tab)" },
            { c: "Explanation of stored procedures", w: "20%", where: "Stored procedures tab: purpose, parameters and source of each one" },
            { c: "Documentation (LMR, DDR)", w: "10%", where: "Relationships & ERD tab (LMR) and Data dictionary tab (DDR); PDFs below" },
          ]} columns={{ c: "Criterion", w: "Weight", where: "Where to see it" }} />
        </section>
        <ul className="glass-card divide-y divide-[var(--hairline)]">
          {DOCS.filter(([f]) => fs.existsSync(path.join(docsDir, f))).map(([f, l]) => (
            <li key={f}><a href={`/docs/${f}`} target="_blank" className="flex items-center gap-2 px-5 py-3 text-sm hover:bg-[var(--tint)]"><FileText size={16} /> {l}</a></li>
          ))}
        </ul>
        <p className="text-xs opacity-60">Engine: {sec?.engine_edition} {sec?.engine_version}. Encrypted at rest (TDE): {sec?.tde_encrypted_at_rest ? "yes" : "no"}.</p>
      </div>
    );
  } else if (tab === "constraints") {
    const type = TYPES.includes(sp.type ?? "") ? sp.type! : "";
    const [counts, rows] = await Promise.all([
      q<{ constraint_type: string; n: number }>("SELECT constraint_type, COUNT(*) AS n FROM careerpath.vw_dd_constraints GROUP BY constraint_type"),
      type
        ? q("SELECT table_name, constraint_type, constraint_name, columns, definition FROM careerpath.vw_dd_constraints WHERE constraint_type = @p0 ORDER BY table_name, constraint_name", [type])
        : q("SELECT table_name, constraint_type, constraint_name, columns, definition FROM careerpath.vw_dd_constraints ORDER BY table_name, type_order, constraint_name"),
    ]);
    const n = Object.fromEntries(counts.map((c) => [c.constraint_type, c.n]));
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Link href={link("constraints")} className={`chip ${!type ? "chip--active" : ""}`}>All</Link>
          {TYPES.map((t) => <Link key={t} href={link("constraints", `&type=${encodeURIComponent(t)}`)} className={`chip ${t === type ? "chip--active" : ""}`}>{t} ({n[t] ?? 0})</Link>)}
        </div>
        <DataTable rows={rows} dense columns={{ table_name: "Table", constraint_type: "Type", constraint_name: "Name", columns: "Column(s)", definition: "Definition" }} />
      </div>
    );
  } else if (tab === "relationships") {
    const rels = await q("SELECT parent_table, parent_columns, child_table, child_columns, relationship_type, cardinality, on_delete, constraint_name FROM careerpath.vw_dd_relationships ORDER BY parent_table, child_table");
    body = (
      <div className="space-y-6">
        {ERDS.filter(([f]) => fs.existsSync(path.join(process.cwd(), "public/erd", f))).map(([f, l]) => (
          <section key={f}>
            <h3 className="font-semibold mb-2">{l}</h3>
            <a href={`/erd/${f}`} target="_blank" className="block glass-card p-2 overflow-auto bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/erd/${f}`} alt={l} className="max-w-full h-auto" />
            </a>
          </section>
        ))}
        <section>
          <h2 className="text-lg font-bold mb-3">Relationship types used</h2>
          <DataTable rows={[
            { t: "One-to-one", e: "accounts → respondents", how: "FK respondents.account_id + UNIQUE (account_id)" },
            { t: "One-to-one (optional)", e: "respondents → assessments", how: "FK + UNIQUE (respondent_uuid): one submission per person" },
            { t: "One-to-many", e: "pathways → competencies; model_versions → model_weights", how: "FK on the child table" },
            { t: "Many-to-many", e: "courses ↔ competencies (Table 3.3)", how: "junction table course_competency_map with a composite PK" },
            { t: "Many-to-many with attributes", e: "job_postings × competencies × coders", how: "posting_codes (code 2/1/0, stated level)" },
            { t: "Ternary", e: "validation_profiles × experts × pathways", how: "expert_ratings with a three-column PK" },
            { t: "Recursive (self)", e: "experts → experts", how: "experts.replaces_expert references experts.expert_code" },
          ]} columns={{ t: "Type", e: "Example", how: "How it is enforced" }} />
        </section>
        <section>
          <h2 className="text-lg font-bold mb-3">All {rels.length} foreign-key relationships</h2>
          <DataTable rows={rels} dense columns={{ parent_table: "Parent (one)", parent_columns: "Parent key", child_table: "Child (many)", child_columns: "Foreign key",
            relationship_type: "Type", cardinality: "Cardinality", on_delete: "On delete", constraint_name: "Constraint" }} />
        </section>
      </div>
    );
  } else if (tab === "dictionary") {
    const tables = await q<{ module: string; table_name: string; description: string; n_columns: number; n_rows: number }>(
      "SELECT module, module_order, table_name, description, n_columns, n_rows FROM careerpath.vw_dd_tables ORDER BY module_order, table_name");
    const sel = tables.some((t) => t.table_name === sp.table) ? sp.table! : "";
    const t = tables.find((x) => x.table_name === sel);
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          <Link href={link("dictionary")} className={`chip text-[11px] ${!sel ? "chip--active" : ""}`}>All tables</Link>
          {tables.map((x) => <Link key={x.table_name} href={link("dictionary", `&table=${x.table_name}`)} className={`chip text-[11px] ${x.table_name === sel ? "chip--active" : ""}`}>{x.table_name}</Link>)}
        </div>
        {!t ? (
          <DataTable rows={tables} columns={{ module: "Module", table_name: "Table", description: "Description", n_columns: "Columns", n_rows: "Rows" }} />
        ) : (
          <>
            <h2 className="text-lg font-bold">{t.table_name}</h2>
            <p className="text-sm opacity-70">{t.description} <span className="opacity-60">({t.module})</span></p>
            <DataTable dense rows={await q("SELECT column_name, data_type, nullability, keys, default_value, references_column, description FROM careerpath.vw_dd_columns WHERE table_name = @p0 ORDER BY column_id", [sel])}
              columns={{ column_name: "Column", data_type: "Data type", nullability: "Null", keys: "Keys", default_value: "Default", references_column: "References", description: "Description" }} />
            <h3 className="font-semibold">Constraints</h3>
            <DataTable dense rows={await q("SELECT constraint_type, constraint_name, columns, definition FROM careerpath.vw_dd_constraints WHERE table_name = @p0 ORDER BY type_order, constraint_name", [sel])}
              columns={{ constraint_type: "Type", constraint_name: "Name", columns: "Column(s)", definition: "Definition" }} />
          </>
        )}
      </div>
    );
  } else if (tab === "procedures" || tab === "views" || tab === "triggers") {
    const rows =
      tab === "procedures"
        ? await q<Record<string, string>>("SELECT routine_name AS name, routine_type AS type, parameters, description, n_lines FROM careerpath.vw_dd_routines ORDER BY CASE WHEN routine_type = 'STORED PROCEDURE' THEN 0 ELSE 1 END, is_demo_only, routine_name")
        : tab === "views"
          ? await q<Record<string, string>>("SELECT view_name AS name, description, n_lines FROM careerpath.vw_dd_views ORDER BY view_name")
          : await q<Record<string, string>>("SELECT trigger_name AS name, table_name, fires_on, description FROM careerpath.vw_dd_triggers ORDER BY table_name, trigger_name");
    const sel = rows.some((r) => r.name === sp.name) ? sp.name! : "";
    const preview = tab === "views" && sel ? (await q(`SELECT TOP (50) * FROM careerpath.${sel}`)) : null; // sel is whitelisted above
    body = (
      <div>
        <p className="text-xs opacity-60 mb-3">Click a name to see its source code.{tab === "procedures" ? " Every write the web app makes is one of these procedures." : ""}</p>
        {sel && <Source name={sel} />}
        {preview && <div className="mb-6"><h3 className="font-semibold mb-2">First rows of {sel}</h3><DataTable rows={preview} dense /></div>}
        <div className="glass-card p-0 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-left opacity-55 border-b border-[var(--hairline)]">
              {Object.keys(rows[0] ?? {}).map((k) => <th key={k} className="py-2 px-3 font-medium">{k.replace(/_/g, " ")}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name} className="border-b border-[var(--hairline)] last:border-0 align-top">
                  {Object.entries(r).map(([k, v]) => (
                    <td key={k} className="py-2 px-3">
                      {k === "name" ? <Link href={link(tab, `&name=${v}`)} className="accent-text hover:underline font-mono">{v}</Link> : k === "parameters" ? <code className="text-[10px]">{v}</code> : String(v ?? "—")}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  } else if (tab === "security") {
    const s = await q1<Record<string, string | boolean>>("SELECT * FROM careerpath.vw_security_status");
    const yn = (v: unknown) => (v ? "yes" : "no");
    body = (
      <div className="space-y-4">
        <DataTable rows={[
          { k: "Database engine", v: `${s?.engine_edition} ${s?.engine_version}` },
          { k: "Encrypted at rest (Transparent Data Encryption)", v: yn(s?.tde_encrypted_at_rest) },
          { k: "Web app connection encrypted (TLS)", v: ["no", "false", "0"].includes(String(process.env.DB_ENCRYPT ?? "yes").toLowerCase()) ? "no" : "yes (Encrypt=true)" },
          { k: "Database user of the web app", v: `${s?.database_user}${s?.in_app_role ? " (member of careerpath_app_role)" : ""}` },
          { k: "May SELECT from tables", v: yn(s?.can_select_tables) },
          { k: "May INSERT into tables", v: yn(s?.can_insert_tables) },
          { k: "May SELECT from views", v: yn(s?.can_select_views) },
          { k: "May EXECUTE stored procedures", v: yn(s?.can_execute_procedures) },
        ]} columns={{ k: "Check", v: "Result" }} />
        <p className="text-xs opacity-60">Passwords are stored as bcrypt hashes. Sign-in sessions keep only a SHA-256 hash of the cookie (table web_sessions). Answers are keyed by a
          random UUID, apart from the account details. An administrator can confirm TLS for every session with
          <code className="mx-1">SELECT login_name, encrypt_option FROM sys.dm_exec_connections c JOIN sys.dm_exec_sessions s ON s.session_id = c.session_id</code>.</p>
        <Source name="vw_security_status" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Database" title="Microsoft SQL," accent="schema careerpath"
        description="Constraints, relationships and ERDs (LMR), the data dictionary (DDR), stored procedures, views and triggers with their source code, read live from the catalog through the careerpath.vw_dd_* views." />
      <nav className="flex flex-wrap gap-2" aria-label="Database sections">
        {(Object.keys(TABS) as Tab[]).map((t) => <Link key={t} href={link(t)} className={`chip ${t === tab ? "chip--active" : ""}`}>{TABS[t]}</Link>)}
      </nav>
      {body}
    </div>
  );
}
