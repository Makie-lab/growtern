/**
 * Printable results report (Phase 2, items C3 and E3). Built on request from the stored
 * results of the signed-in owner; it carries no name or e-mail, and the page runs no scripts.
 */
import { escapeHtml } from "@/lib/email";
import { competencyByCode, pathwayById } from "@/data/study/pathways";
import { resourcesFor } from "@/data/study/resources";
import { ROLES, ROLES_SOURCE_NOTE } from "@/data/study/roles";
import { STUDY_TITLE } from "@/data/study/consent";
import { fmtDateTime, fmtLevel, fmtRank, fmtRF, fmtS, fmtWeight } from "@/lib/study/format";
import type { RespondentResult } from "@/lib/study/scoring";
import { PLACEHOLDER_NOTE, PROVISIONAL_NOTE, SNAPSHOT_NOTE } from "@/data/study/resultsText";

export function renderReport(result: RespondentResult, submittedAt: Date | null): string {
  const e = escapeHtml;
  const recommended = new Set(result.recommended);
  const top = result.pathways[0];
  const recommendation = `<h2>${result.recommended.length > 1 ? "Recommended career pathways (tied)" : "Recommended career pathway"}: ${result.recommended
    .map((id) => e(pathwayById[id].name))
    .join(" and ")}</h2>
<p>${result.recommended.length > 1 ? "These pathways share" : "This pathway has"} your highest match score (S<sub>p</sub> ${fmtS(top.S)} of 5${result.recommended.length > 1 ? "" : `; requirement fit ${fmtRF(top.RF)}`}). The match score combines your course grades (Part II) and your self-ratings (Part III), weighted by how often entry-level job postings ask for each competency.</p>
${result.recommended
  .map(
    (id) =>
      `<h3>Entry-level roles${result.recommended.length > 1 ? ` in ${e(pathwayById[id].shortName)}` : " to look for"}</h3><ul>${ROLES[id]
        .map((r) => `<li><strong>${e(r.title)}</strong>${r.alsoCalled ? ` (also: ${e(r.alsoCalled)})` : ""}</li>`)
        .join("")}</ul>`,
  )
  .join("")}
<p class="muted">${e(ROLES_SOURCE_NOTE)}</p>`;

  const ranking = result.pathways
    .map(
      (p) =>
        `<tr><td>${e(fmtRank(p.rank))}${p.tied ? " (tied)" : ""}</td><td>${e(pathwayById[p.pathway].name)}${recommended.has(p.pathway) ? " <strong>(recommended)</strong>" : ""}</td><td class="n">${fmtS(p.S)}</td><td class="n">${fmtRF(p.RF)}</td></tr>`,
    )
    .join("");

  const details = result.pathways
    .map((p) => {
      const gaps = p.topGaps.length
        ? `<ol>${p.topGaps
            .map((g) => {
              const resources = resourcesFor(g.code)
                .map((r) => `<li>${e(r.title)} (${e(r.provider)}): ${e(r.url)}</li>`)
                .join("");
              return `<li><strong>${e(g.code)} ${e(competencyByCode[g.code].name)}</strong>: your level ${fmtLevel(g.C)}, required ${g.required}, deficit ${fmtLevel(g.deficit)}, weighted gap ${g.weightedGap.toFixed(3)}<ul>${resources}</ul></li>`;
            })
            .join("")}</ol>`
        : "<p>You meet or exceed the required level in every competency of this pathway.</p>";
      const rows = p.competencies
        .map(
          (c) =>
            `<tr><td>${e(c.code)} ${e(competencyByCode[c.code].name)}</td><td class="n">${c.A}</td><td class="n">${c.G === null ? "–" : fmtLevel(c.G)}</td><td class="n">${fmtLevel(c.C)}</td><td class="n">${fmtWeight(c.weight)}</td><td class="n">${c.required}</td><td class="n">${c.meetsRequired ? "met" : fmtLevel(c.deficit)}</td></tr>`,
        )
        .join("");
      return `<section><h2>${e(pathwayById[p.pathway].name)}: rank ${e(fmtRank(p.rank))}</h2>
<p>Match score S<sub>p</sub> ${fmtS(p.S)} of 5 · Requirement fit RF<sub>p</sub> ${fmtRF(p.RF)}</p>
<h3>Largest competency gaps and free resources</h3>${gaps}
<table><thead><tr><th>Competency</th><th>A</th><th>G</th><th>C</th><th>Weight</th><th>Required</th><th>Deficit</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    })
    .join("");

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/>
<meta name="robots" content="noindex"/>
<title>GrowTern readiness report</title>
<style>
body{font-family:Inter,Arial,sans-serif;max-width:820px;margin:32px auto;padding:0 16px;color:#0a0a0a;line-height:1.45}
h1,h2{color:#1e3a5f}h1{font-size:24px;margin-bottom:4px}h2{font-size:18px;margin-top:28px}h3{font-size:14px;margin-bottom:4px}
table{border-collapse:collapse;width:100%;font-size:12px;margin-top:8px}td,th{border:1px solid #e5e7eb;padding:5px 8px;text-align:left}td.n{text-align:right;font-variant-numeric:tabular-nums}
.note{font-size:12px;background:#f5f7fa;border-left:3px solid #1e3a5f;padding:8px 12px}.warn{border-left-color:#d97706;background:#fffbeb}
.muted{font-size:11px;color:#555}section{break-inside:avoid-page}
@media print{body{margin:0}a{color:inherit}}
</style></head><body>
<h1>GrowTern readiness report</h1>
<p class="muted">${e(STUDY_TITLE)}</p>
${submittedAt ? `<p class="muted">Submitted ${e(fmtDateTime(submittedAt))} (Philippine time)</p>` : ""}
<p class="note">${e(SNAPSHOT_NOTE)}</p>
${result.modelKind === "provisional" ? `<p class="note warn">${e(PROVISIONAL_NOTE)}</p>` : ""}
${result.modelKind === "placeholder" ? `<p class="note warn">${e(PLACEHOLDER_NOTE)}</p>` : ""}
${recommendation}
<h2>Readiness ranking</h2>
<table><thead><tr><th>Rank</th><th>Pathway</th><th>Match score S<sub>p</sub></th><th>Requirement fit RF<sub>p</sub></th></tr></thead><tbody>${ranking}</tbody></table>
${details}
<p class="muted">A = self-rating (Part III); G = grade score from the mapped Part II courses; C = composite score, (A + G) / 2, or A when no mapped course has a final grade.
S<sub>p</sub> = Σ weight × C. RF<sub>p</sub> = 100% × Σ weight × min(C / required, 1). Deficit = max(0, required − C). Model ${e(result.modelVersion)}.</p>
<p class="muted">To save this report, use your browser's Print command (Ctrl+P, or Cmd+P on a Mac) and choose "Save as PDF".</p>
</body></html>`;
}
