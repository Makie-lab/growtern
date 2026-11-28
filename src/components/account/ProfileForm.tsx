"use client";

import { useEffect, useState } from "react";
import { BookOpen, GraduationCap, Loader2, UserX } from "lucide-react";
import { setUserPreferences } from "@/data/userTypes";

/**
 * Personal account card. The respondent status comes from Part I of the questionnaire (BSIT Graduating
 * Student or BSIT Fresh Graduate), so it is shown here, not edited. No other personal details are
 * collected (Appendix D, "Data collected").
 */
export default function ProfileForm({
  email,
  status,
  consentedAt,
  expertReview,
  canWithdraw,
}: {
  email: string;
  status: "graduating" | "fresh_graduate" | null;
  consentedAt: string | null;
  expertReview: boolean;
  canWithdraw: boolean;
}) {
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Keep the explore page's personalisation in line with Part I.
  useEffect(() => {
    if (status) setUserPreferences({ userType: status === "graduating" ? "student" : "graduate", createdAt: new Date().toISOString() });
  }, [status]);

  async function withdraw(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/questionnaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: "withdraw", data: { confirm } }),
    });
    const body = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(body.error ?? "Could not withdraw.");
    window.location.href = "/dashboard";
  }

  const types = [
    { value: "graduating", label: "BSIT Graduating Student", Icon: BookOpen },
    { value: "fresh_graduate", label: "BSIT Fresh Graduate", Icon: GraduationCap },
  ] as const;

  return (
    <section className="glass-card p-5 space-y-4" id="withdraw">
      <div>
        <h2 className="font-semibold mb-1">Profile</h2>
        <p className="text-xs opacity-55 break-all">{email}</p>
      </div>
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-wider opacity-50 mb-2">Respondent status (Part I)</p>
        <div className="grid grid-cols-1 gap-2">
          {types.map(({ value, label, Icon }) => (
            <div key={value} className={`test-option ${status === value ? "test-option--picked" : "opacity-50"}`}>
              <Icon size={16} className="flex-shrink-0 mt-0.5" /> <span className="text-xs">{label}</span>
            </div>
          ))}
        </div>
        {!status && <p className="text-[11px] opacity-55 mt-2">Set when you answer Part I of the questionnaire.</p>}
      </div>
      {consentedAt && (
        <p className="text-[11px] opacity-60">
          Consent given {new Date(consentedAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" })} · expert review{" "}
          {expertReview ? "allowed" : "not allowed"}.
        </p>
      )}
      {canWithdraw && (
        <form onSubmit={withdraw} className="border-t border-[var(--hairline)] pt-4 space-y-2">
          <p className="text-xs font-semibold flex items-center gap-1.5"><UserX size={14} /> Withdraw from the study</p>
          <p className="text-[11px] opacity-60">Removes all your answers and results (RA 10173). Your account stays. Type WITHDRAW to confirm.</p>
          <input className="w-full text-sm px-3 py-2 rounded-xl border border-[var(--hairline-strong)] bg-transparent" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} placeholder="WITHDRAW" aria-label="Type WITHDRAW to confirm" />
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button className="btn-secondary text-xs" disabled={busy || confirm !== "WITHDRAW"}>
            {busy && <Loader2 size={14} className="animate-spin" />} Remove my responses
          </button>
        </form>
      )}
    </section>
  );
}
