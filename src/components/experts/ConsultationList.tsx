"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Loader2 } from "lucide-react";
import type { RequestView } from "@/server/guidance";

const STATE_STYLE: Record<RequestView["state"], string> = {
  pending: "text-amber-600",
  accepted: "text-sky-600",
  completed: "text-emerald-600",
  declined: "opacity-50",
  cancelled: "opacity-50",
};

type Action = { to: "accepted" | "declined" | "completed" | "cancelled"; label: string; primary?: boolean };

function actionsFor(viewer: "learner" | "expert", state: RequestView["state"]): Action[] {
  if (viewer === "expert" && state === "pending") return [{ to: "accepted", label: "Accept", primary: true }, { to: "declined", label: "Decline" }];
  if (viewer === "expert" && state === "accepted") return [{ to: "completed", label: "Mark completed", primary: true }];
  if (viewer === "learner" && (state === "pending" || state === "accepted")) return [{ to: "cancelled", label: "Cancel request" }];
  return [];
}

/** Consultation requests with their lifecycle actions, for learners and experts. */
export default function ConsultationList({ requests, viewer }: { requests: RequestView[]; viewer: "learner" | "expert" }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function post(url: string, body: unknown, key: string) {
    setBusy(key);
    setError(null);
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!res.ok) setError((await res.json().catch(() => ({}))).error ?? "Action failed");
    setBusy(null);
    router.refresh();
  }

  if (requests.length === 0) return <p className="text-xs opacity-50">No requests yet.</p>;

  return (
    <div className="space-y-3">
      {error && <p className="text-[11px] text-red-500">{error}</p>}
      {requests.map((r) => (
        <article key={r.id} className="border border-dashed border-[var(--hairline-strong)] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold truncate">{viewer === "learner" ? r.expertName : r.learnerName}</span>
            <span className={`capitalize ${STATE_STYLE[r.state]}`}>{r.state}</span>
          </div>
          <p className="text-[11px] opacity-55">
            {r.preferredMode} · {new Date(r.createdAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" })}
          </p>
          {viewer === "expert" && <p className="text-xs opacity-80 whitespace-pre-line">{r.message}</p>}
          {r.share && (
            <p className="text-[11px] flex items-center gap-2 flex-wrap">
              {r.share.active ? (
                <>
                  <a href={`/reports/${r.share.attemptId}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                    <FileText size={12} /> Shared result
                  </a>
                  {viewer === "learner" && (
                    <button
                      type="button"
                      disabled={busy !== null}
                      onClick={() => post(`/api/v1/shares/${r.share!.id}/revoke`, {}, `share-${r.id}`)}
                      className="opacity-60 hover:opacity-100 hover:text-red-500"
                    >
                      Revoke access
                    </button>
                  )}
                </>
              ) : (
                <span className="opacity-50">Result access revoked</span>
              )}
            </p>
          )}
          {actionsFor(viewer, r.state).length > 0 && (
            <div className="flex gap-2 pt-1">
              {actionsFor(viewer, r.state).map((a) => (
                <button
                  key={a.to}
                  type="button"
                  disabled={busy !== null}
                  onClick={() => post(`/api/v1/consultations/${r.id}/transition`, { to: a.to, expectedRevision: r.revision }, `${r.id}-${a.to}`)}
                  className={`${a.primary ? "btn-primary" : "btn-secondary"} text-[11px] px-3 py-1.5 inline-flex items-center gap-1`}
                >
                  {busy === `${r.id}-${a.to}` && <Loader2 size={12} className="animate-spin" />} {a.label}
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
