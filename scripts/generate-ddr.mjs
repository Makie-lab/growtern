#!/usr/bin/env node
/**
 * Writes the Data Dictionary Report from the live database (views careerpath.vw_dd_*):
 *   docs/DDR.md        Markdown data dictionary
 *   docs/catalog.json  the same data for tools/make_erd.py and tools/make_docs.py
 *   node scripts/generate-ddr.mjs     (the web-app login is enough)
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { connect } from "./db-pool.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pool = await connect();
const q = async (t) => (await pool.request().query(t)).recordset;
const iso = (v) => (v instanceof Date ? v.toISOString() : v);
const clean = (rows) => rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, iso(v)])));
const cat = {
  generated: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }),
  engine: (await q("SELECT engine_edition, engine_version, tde_encrypted_at_rest FROM careerpath.vw_security_status"))[0],
  summary: await q("SELECT object_type, n FROM careerpath.vw_dd_summary ORDER BY seq"),
  tables: await q("SELECT module, module_order, table_name, description, n_columns FROM careerpath.vw_dd_tables ORDER BY module_order, table_name"),
  columns: await q("SELECT table_name, column_id, column_name, data_type, nullability, keys, default_value, references_column, description FROM careerpath.vw_dd_columns ORDER BY module_order, table_name, column_id"),
  constraints: await q("SELECT table_name, constraint_type, constraint_name, columns, definition FROM careerpath.vw_dd_constraints ORDER BY table_name, type_order, constraint_name"),
  relationships: await q("SELECT parent_table, parent_columns, child_table, child_columns, constraint_name, relationship_type, cardinality, is_optional, on_delete FROM careerpath.vw_dd_relationships ORDER BY parent_table, child_table, constraint_name"),
  routines: await q("SELECT routine_name, routine_type, parameters, description, n_lines, is_demo_only FROM careerpath.vw_dd_routines ORDER BY routine_type DESC, is_demo_only, routine_name"),
  views: await q("SELECT view_name, description, n_lines FROM careerpath.vw_dd_views ORDER BY view_name"),
  triggers: await q("SELECT trigger_name, table_name, fires_on, description FROM careerpath.vw_dd_triggers ORDER BY table_name, trigger_name"),
};
await pool.close();
for (const k of Object.keys(cat)) if (Array.isArray(cat[k])) cat[k] = clean(cat[k]);
fs.writeFileSync(path.join(root, "docs/catalog.json"), JSON.stringify(cat, null, 2));

const e = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
let md = `# Data Dictionary Report (DDR)\n\nDatabase \`careerpath\`, schema \`careerpath\`, Microsoft SQL (T-SQL): ${cat.engine.engine_edition} ${cat.engine.engine_version}. ` +
  `Generated from the live catalog by \`node scripts/generate-ddr.mjs\` on ${cat.generated} (views \`careerpath.vw_dd_*\`). ` +
  "Do not edit by hand: change the SQL and run the generator again. The same dictionary is shown in the system under *Research → Database → Data dictionary*.\n\n" +
  "Legend: **PK** primary key, **FK** foreign key, **UQ** unique, **CK** check, **DF** default, **ID** identity (auto-number).\n\n## 1. Object summary\n\n| Object | Count |\n|---|---|\n";
for (const s of cat.summary) md += `| ${s.object_type} | ${s.n} |\n`;
md += "\n## 2. Tables\n\n| # | Module | Table | Description | Columns |\n|---|---|---|---|---|\n";
cat.tables.forEach((t, i) => (md += `| ${i + 1} | ${e(t.module)} | [\`${t.table_name}\`](#${t.table_name}) | ${e(t.description)} | ${t.n_columns} |\n`));
md += "\n## 3. Columns and constraints by table\n";
for (const t of cat.tables) {
  md += `\n### ${t.table_name}\n\n${e(t.description)}\n\n| Column | Data type | Null | Keys | Default | References | Description |\n|---|---|---|---|---|---|---|\n`;
  for (const c of cat.columns.filter((c) => c.table_name === t.table_name)) {
    md += `| \`${c.column_name}\` | ${c.data_type} | ${c.nullability} | ${c.keys} | ${c.default_value === null ? "" : "`" + e(c.default_value) + "`"} | ${c.references_column ? "`" + c.references_column + "`" : ""} | ${e(c.description)} |\n`;
  }
  md += "\n| Constraint | Type | Column(s) | Definition |\n|---|---|---|---|\n";
  for (const c of cat.constraints.filter((c) => c.table_name === t.table_name)) {
    md += `| \`${c.constraint_name}\` | ${c.constraint_type} | ${e(c.columns)} | ${c.definition === null ? "" : "`" + e(c.definition) + "`"} |\n`;
  }
}
md += "\n## 4. Relationships\n\n| Parent (one) | Child (many) | Foreign key | Type | Cardinality | On delete |\n|---|---|---|---|---|---|\n";
for (const r of cat.relationships) md += `| \`${r.parent_table}\` (${r.parent_columns}) | \`${r.child_table}\` | \`${r.constraint_name}\` (${r.child_columns}) | ${r.relationship_type} | ${r.cardinality} | ${r.on_delete} |\n`;
md += "\n## 5. Views\n\n| View | What it returns |\n|---|---|\n";
for (const v of cat.views) md += `| \`${v.view_name}\` | ${e(v.description)} |\n`;
md += "\n## 6. Stored procedures and functions\n\nExplanations: `docs/STORED_PROCEDURES.md`.\n\n| Name | Type | Parameters | What it does |\n|---|---|---|---|\n";
for (const r of cat.routines) md += `| \`${r.routine_name}\` | ${r.routine_type} | \`${e(r.parameters)}\` | ${e(r.description)} |\n`;
md += "\n## 7. Triggers\n\n| Trigger | Table | Fires on | Rule |\n|---|---|---|---|\n";
for (const t of cat.triggers) md += `| \`${t.trigger_name}\` | \`${t.table_name}\` | ${t.fires_on} | ${e(t.description)} |\n`;
fs.writeFileSync(path.join(root, "docs/DDR.md"), md);
console.log(`docs/DDR.md and docs/catalog.json written (${cat.tables.length} tables, ${cat.columns.length} columns).`);
