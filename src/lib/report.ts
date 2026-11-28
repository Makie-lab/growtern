/** Printable results page (standalone HTML, no scripts). */
import { escapeHtml } from "@/lib/email";
import { readinessLabel, type Result } from "@/lib/questionnaire";

export function renderReport(name: string | null, r: Result): string {
  const e = escapeHtml;
  const date = new Date(r.assessment.submitted_at).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "long", timeStyle: "short" });
  const ranking = r.ranking.map((x) => `<tr><td>${Number(x.readiness_rank)}</td><td><b>${e(x.name)}</b></td><td>${x.match_score.toFixed(2)}</td><td>${x.requirement_fit?.toFixed(1) ?? "—"}%</td><td>${readinessLabel(x.requirement_fit)}</td></tr>`).join("");
  const sections = r.ranking.map((x) => {
    const rows = r.scores.filter((s) => s.pathway_id === x.pathway_id).map((s) =>
      `<tr><td>${e(s.code)} ${e(s.name)}</td><td>${(s.ahp_weight * 100).toFixed(1)}%</td><td>${s.a_score.toFixed(0)}</td><td>${s.g_score === null ? "—" : s.g_score.toFixed(2)}</td><td>${s.c_score.toFixed(2)}</td><td>${s.required_level}</td></tr>`).join("");
    const gaps = r.gaps.filter((g) => g.pathway_id === x.pathway_id).map((g) =>
      `<li><b>${e(g.name)}</b>: score ${g.c_score.toFixed(2)}, required ${g.required_level}<ul>${g.resources.map((res) => `<li>${e(res.title)} (${e(res.provider)}): ${e(res.url)}</li>`).join("")}</ul></li>`).join("");
    return `<h2>${e(x.name)}</h2><table><tr><th>Competency</th><th>AHP weight</th><th>Self</th><th>Grade</th><th>Score</th><th>Required</th></tr>${rows}</table>
      <h3>What to improve first</h3>${gaps ? `<ol>${gaps}</ol>` : "<p>You meet the required level in every competency of this pathway.</p>"}`;
  }).join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Readiness report</title><style>
  body{font:14px/1.5 system-ui,Arial,sans-serif;color:#111;max-width:860px;margin:24px auto;padding:0 16px}
  h1{font-size:22px;margin:0}h2{font-size:17px;margin-top:28px}h3{font-size:14px}table{border-collapse:collapse;width:100%;font-size:12px}
  th,td{border:1px solid #ccc;padding:4px 6px;text-align:left}th{background:#f2f2f2}.muted{color:#555;font-size:12px}
  @media print{a{color:#111}}</style></head><body>
  <h1>Career pathway readiness report</h1>
  <p class="muted">${e(name ?? "Respondent")} · submitted ${e(date)}</p>
  <p>The pathway you are most ready for now is <b>${e(r.assessment.top_pathway_name)}</b>. This is a snapshot of current readiness, not a final career verdict.</p>
  <table><tr><th>Rank</th><th>Pathway</th><th>Match score (/5)</th><th>Requirement fit</th><th>Readiness</th></tr>${ranking}</table>
  ${sections}
  <p class="muted">Match score = Σ AHP weight × competency score; competency score = (self-rating + grade score) / 2, or the self-rating alone when no mapped course has a grade. Weights come from coded Philippine entry-level job postings.</p>
  </body></html>`;
}
