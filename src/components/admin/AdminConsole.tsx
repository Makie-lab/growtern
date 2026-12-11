"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import type { AdminOverview } from "@/server/admin";

type Templates = Record<string, { judgements: number[][]; careerJudgements: Record<string, number[][]> }>;
type ResourceRow = { id: string; title: string; provider: string; url: string; status: string; competencies: string[] };

const card = "glass-card p-5";
const th = "text-left font-medium opacity-50 py-1.5 pr-3";
const td = "py-1.5 pr-3 align-top";
const fmt = (v: string | null) => (v ? new Date(v).toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "short", timeStyle: "short" }) : "—");

function ActionButton({ k, onClick, children, primary, busy }: { k: string; onClick: () => void; children: React.ReactNode; primary?: boolean; busy: string | null }) {
  return (
    <button
      type="button"
      disabled={busy !== null}
      onClick={onClick}
      className={`${primary ? "btn-primary" : "btn-secondary"} text-[11px] px-2.5 py-1 inline-flex items-center gap-1`}
    >
      {busy === k && <Loader2 size={11} className="animate-spin" />} {children}
    </button>
  );
}

export default function AdminConsole({
  overview,
  resources,
  templates,
  role,
  selfId,
}: {
  overview: AdminOverview;
  resources: ResourceRow[];
  templates: Templates;
  role: "learner" | "expert" | "reviewer" | "admin";
  selfId: string;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [draftPathway, setDraftPathway] = useState(Object.keys(templates)[0]);
  const [draftJson, setDraftJson] = useState(JSON.stringify(templates[Object.keys(templates)[0]], null, 1));
  const isAdmin = role === "admin";
  const isReviewer = role === "reviewer";

  async function call(key: string, url: string, body: unknown, success: string) {
    setBusy(key);
    setMessage(null);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    setMessage(res.ok ? { ok: true, text: success } : { ok: false, text: data.error ?? "Action failed" });
    setBusy(null);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {message && (
        <p role="status" className={`text-xs ${message.ok ? "text-emerald-600" : "text-red-500"}`}>
          {message.text}
        </p>
      )}

      {/* Reporting */}
      <section className={card}>
        <h2 className="font-semibold mb-1">Platform summary (de-identified)</h2>
        <p className="text-[11px] opacity-55 mb-3">Groups with fewer than 10 results are suppressed.</p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {overview.aggregates.length === 0 && <p className="opacity-50">No submitted results yet.</p>}
          {overview.aggregates.map((a) => (
            <div key={a.pathway} className="border border-dashed border-[var(--hairline-strong)] p-3">
              <p className="font-semibold">{a.pathway}</p>
              <p className="opacity-70">{a.results === null ? "< 10 results (suppressed)" : `${a.results} results · avg ${a.averageAhpScore}`}</p>
            </div>
          ))}
        </div>
        <p className="text-[11px] opacity-60 mt-3">
          Consultations: {Object.entries(overview.consultations).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"} · Notification jobs:{" "}
          {Object.entries(overview.jobStats).map(([k, v]) => `${k} ${v}`).join(" · ") || "none"}
        </p>
      </section>

      {/* Experts */}
      <section className={card}>
        <h2 className="font-semibold mb-1">Experts</h2>
        <p className="text-[11px] opacity-55 mb-3">Only verified, active experts are listed and can receive requests. Link a verified account before verifying.</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[640px]">
            <thead>
              <tr><th className={th}>Expert</th><th className={th}>Pathway</th><th className={th}>Account</th><th className={th}>Status</th><th className={th} /></tr>
            </thead>
            <tbody>
              {overview.experts.map((e) => (
                <tr key={e.id} className="border-t border-[var(--hairline)]">
                  <td className={td}>{e.name}</td>
                  <td className={td}>{e.pathway}</td>
                  <td className={td}>{e.accountEmail ?? <span className="opacity-50">not linked</span>}</td>
                  <td className={td}>{e.verified ? "verified" : "unverified"}{e.active ? "" : " · inactive"}</td>
                  <td className={`${td} text-right space-x-1 whitespace-nowrap`}>
                    {isAdmin && (
                      <>
                        <ActionButton busy={busy} k={`v-${e.id}`} primary={!e.verified} onClick={() => call(`v-${e.id}`, `/api/v1/admin/experts/${e.id}`, { verified: !e.verified }, `${e.name} ${e.verified ? "unverified" : "verified"}`)}>
                          {e.verified ? "Unverify" : "Verify"}
                        </ActionButton>
                        <ActionButton busy={busy} k={`a-${e.id}`} onClick={() => call(`a-${e.id}`, `/api/v1/admin/experts/${e.id}`, { active: !e.active }, `${e.name} updated`)}>
                          {e.active ? "Deactivate" : "Activate"}
                        </ActionButton>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Content & models */}
      <section className={card}>
        <h2 className="font-semibold mb-1">Assessment content and AHP models</h2>
        <p className="text-[11px] opacity-55 mb-3">
          Published versions are immutable. A model reviewer other than the author publishes drafts; models need every consistency ratio below 0.10.
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <table className="w-full text-xs">
            <thead><tr><th className={th}>Scoring model</th><th className={th}>Max CR</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody>
              {overview.models.map((m) => (
                <tr key={m.id} className="border-t border-[var(--hairline)]">
                  <td className={td}>{m.pathway_id} v{m.version}<br /><span className="opacity-50">{m.created_by_email ?? "bootstrap"}</span></td>
                  <td className={`${td} tabular-nums ${m.max_cr >= 0.1 ? "text-red-500" : ""}`}>{m.max_cr.toFixed(4)}</td>
                  <td className={td}>{m.status}<br /><span className="opacity-50">{m.approved_by_email ?? ""}</span></td>
                  <td className={`${td} text-right`}>
                    {isReviewer && m.status === "draft" && (
                      <ActionButton busy={busy} k={`pm-${m.id}`} primary onClick={() => call(`pm-${m.id}`, "/api/v1/admin/publish", { kind: "scoring_model", id: m.id }, "Model published")}>Publish</ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <table className="w-full text-xs">
            <thead><tr><th className={th}>Question set</th><th className={th}>Items</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody>
              {overview.assessmentVersions.map((v) => (
                <tr key={v.id} className="border-t border-[var(--hairline)]">
                  <td className={td}>{v.pathway_id} v{v.version}</td>
                  <td className={td}>{v.question_count}</td>
                  <td className={td}>{v.status}</td>
                  <td className={`${td} text-right`}>
                    {isReviewer && v.status === "draft" && (
                      <ActionButton busy={busy} k={`pa-${v.id}`} primary onClick={() => call(`pa-${v.id}`, "/api/v1/admin/publish", { kind: "assessment_version", id: v.id }, "Question set published")}>Publish</ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="mt-5">
          <summary className="text-xs font-semibold cursor-pointer">Propose a new AHP model (draft)</summary>
          <div className="mt-3 space-y-2">
            <p className="text-[11px] opacity-60">
              Edit the upper-triangle pairwise judgements (Saaty 1–9 scale; use fractions like 0.5 for 1/2). The draft is saved with its consistency
              ratios; a reviewer publishes it. Existing results keep the model they were scored with.
            </p>
            <select
              value={draftPathway}
              onChange={(e) => {
                setDraftPathway(e.target.value);
                setDraftJson(JSON.stringify(templates[e.target.value], null, 1));
              }}
              className="text-xs px-2 py-1.5 border border-[var(--hairline-strong)] bg-transparent"
              aria-label="Pathway"
            >
              {Object.keys(templates).map((p) => <option key={p}>{p}</option>)}
            </select>
            <textarea
              value={draftJson}
              onChange={(e) => setDraftJson(e.target.value)}
              rows={12}
              spellCheck={false}
              className="w-full font-mono text-[11px] p-3 border border-[var(--hairline-strong)] bg-transparent"
              aria-label="Judgements JSON"
            />
            <ActionButton
              busy={busy}
              k="draft"
              primary
              onClick={() => {
                let parsed: unknown;
                try {
                  parsed = JSON.parse(draftJson);
                } catch {
                  setMessage({ ok: false, text: "The judgements are not valid JSON" });
                  return;
                }
                void call("draft", "/api/v1/admin/models", { pathwayId: draftPathway, ...(parsed as object) }, "Draft model saved. A reviewer can now publish it.");
              }}
            >
              Save draft
            </ActionButton>
          </div>
        </details>
      </section>

      {/* Notifications */}
      <section className={card}>
        <h2 className="font-semibold mb-1">Notification review queue</h2>
        <p className="text-[11px] opacity-55 mb-3">Jobs that failed five times or were rejected permanently. Check the cause before re-queueing.</p>
        {overview.reviewJobs.length === 0 ? (
          <p className="text-xs opacity-50">Empty.</p>
        ) : (
          <table className="w-full text-xs">
            <thead><tr><th className={th}>Template</th><th className={th}>Attempts</th><th className={th}>Last error</th><th className={th}>Updated</th><th className={th} /></tr></thead>
            <tbody>
              {overview.reviewJobs.map((j) => (
                <tr key={j.id} className="border-t border-[var(--hairline)]">
                  <td className={td}>{j.template}</td>
                  <td className={td}>{j.attempts}</td>
                  <td className={`${td} opacity-70`}>{j.last_error}</td>
                  <td className={td}>{fmt(j.updated_at)}</td>
                  <td className={`${td} text-right`}>
                    {isAdmin && <ActionButton busy={busy} k={`j-${j.id}`} onClick={() => call(`j-${j.id}`, `/api/v1/admin/jobs/${j.id}`, {}, "Job re-queued")}>Re-queue</ActionButton>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Accounts */}
      <section className={card}>
        <h2 className="font-semibold mb-3">Accounts and roles</h2>
        <div className="overflow-x-auto max-h-[420px]">
          <table className="w-full text-xs min-w-[640px]">
            <thead><tr><th className={th}>Email</th><th className={th}>Name</th><th className={th}>Email verified</th><th className={th}>Role</th></tr></thead>
            <tbody>
              {overview.accounts.map((a) => (
                <tr key={a.id} className="border-t border-[var(--hairline)]">
                  <td className={td}>{a.email}{a.legacyUnclaimed && <span className="opacity-50"> · migrated, unclaimed</span>}</td>
                  <td className={td}>{a.name ?? "—"}</td>
                  <td className={td}>{a.verified ? "yes" : "no"}</td>
                  <td className={td}>
                    {isAdmin && a.id !== selfId ? (
                      <select
                        value={a.role}
                        disabled={busy !== null}
                        onChange={(e) => call(`r-${a.id}`, `/api/v1/admin/accounts/${a.id}`, { role: e.target.value }, `${a.email} is now ${e.target.value}`)}
                        className="text-xs px-1 py-0.5 border border-[var(--hairline-strong)] bg-transparent"
                        aria-label={`Role for ${a.email}`}
                      >
                        {["learner", "expert", "reviewer", "admin"].map((r) => <option key={r}>{r}</option>)}
                      </select>
                    ) : (
                      a.role
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Resources */}
      <section className={card}>
        <h2 className="font-semibold mb-1">Learning resources matched to gaps</h2>
        <p className="text-[11px] opacity-55 mb-3">Retire links that are broken or no longer relevant. Target: 95% of sampled links valid, reviewed monthly.</p>
        <div className="overflow-x-auto max-h-[360px]">
          <table className="w-full text-xs min-w-[640px]">
            <thead><tr><th className={th}>Resource</th><th className={th}>Competencies</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r.id} className="border-t border-[var(--hairline)]">
                  <td className={td}><a href={r.url} target="_blank" rel="noopener noreferrer" className="underline">{r.title}</a></td>
                  <td className={`${td} opacity-70`}>{r.competencies.filter(Boolean).join(", ")}</td>
                  <td className={td}>{r.status}</td>
                  <td className={`${td} text-right`}>
                    {isAdmin && (
                      <ActionButton busy={busy} k={`res-${r.id}`} onClick={() => call(`res-${r.id}`, `/api/v1/admin/resources/${r.id}`, { status: r.status === "active" ? "retired" : "active" }, `${r.title} updated`)}>
                        {r.status === "active" ? "Retire" : "Restore"}
                      </ActionButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Governance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className={card}>
          <h2 className="font-semibold mb-1">Migration exceptions</h2>
          <p className="text-[11px] opacity-55 mb-3">Prototype records held back by the JSON import for the data steward to review.</p>
          {overview.exceptions.length === 0 ? (
            <p className="text-xs opacity-50">None.</p>
          ) : (
            <ul className="text-xs space-y-1 max-h-[300px] overflow-y-auto">
              {overview.exceptions.map((e) => (
                <li key={e.id}><span className="font-semibold">{e.legacy_type}</span> {e.legacy_id ?? "?"} · <span className="opacity-70">{e.reason}</span></li>
              ))}
            </ul>
          )}
        </section>
        <section className={card}>
          <h2 className="font-semibold mb-3">Access audit (latest 50)</h2>
          <ul className="text-[11px] space-y-1 max-h-[300px] overflow-y-auto">
            {overview.auditLog.length === 0 && <li className="opacity-50">No entries.</li>}
            {overview.auditLog.map((l) => (
              <li key={l.id}>
                <span className={l.decision === "deny" ? "text-red-500" : "text-emerald-600"}>{l.decision}</span> {l.action} {l.resource_type}{" "}
                <span className="opacity-50">{l.resource_id?.slice(0, 8)} · {l.actor_email ?? "anonymous"} · {l.reason ?? ""} · {fmt(l.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
