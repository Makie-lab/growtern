"use client";

import { useMemo } from "react";
import {
  CURRENT_JOB_OPTIONS,
  CURRENT_JOB_PROMPT,
  GRADUATION_DATE_PROMPT,
  MONTHS,
  RESPONDENT_STATUS_OPTIONS,
  type CurrentJobPathway,
  type RespondentStatus,
} from "@/data/study/survey";
import type { ProfileAnswers } from "@/lib/study/validate";
import Choice from "./Choice";

export interface ProfileValue {
  status: RespondentStatus | "";
  gradMonth: string;
  gradYear: string;
  currentJob: CurrentJobPathway | "";
}

export const EMPTY_PROFILE: ProfileValue = { status: "", gradMonth: "", gradYear: "", currentJob: "" };

export function profileValue(p: ProfileAnswers | undefined): ProfileValue {
  return p ? { status: p.status, gradMonth: String(p.gradMonth), gradYear: String(p.gradYear), currentJob: p.currentJob ?? "" } : EMPTY_PROFILE;
}

/** The data the server checks (Part I). */
export function profilePayload(p: ProfileValue) {
  return { status: p.status, gradMonth: Number(p.gradMonth), gradYear: Number(p.gradYear), currentJob: p.status === "fresh_graduate" ? p.currentJob || null : null };
}

/** What is still missing in Part I, or null (the server checks the graduation window). */
export function profileProblem(p: ProfileValue): string | null {
  if (!p.status) return "Choose your respondent status.";
  if (!p.gradMonth || !p.gradYear) return "Choose your graduation month and year.";
  return null;
}

/** Part I. Demographic Profile (Appendix D), filled in when the account is created. */
export default function ProfileFields({ value, onChange }: { value: ProfileValue; onChange: (v: ProfileValue) => void }) {
  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 2, y - 1, y, y + 1, y + 2, y + 3];
  }, []);
  const set = (patch: Partial<ProfileValue>) => onChange({ ...value, ...patch });
  const select = "text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent";
  return (
    <div className="space-y-6">
      <fieldset>
        <legend className="text-sm font-semibold mb-2">1. Respondent status (choose one):</legend>
        <div className="space-y-2">
          {RESPONDENT_STATUS_OPTIONS.map((o) => (
            <Choice key={o.value} name="status" checked={value.status === o.value} onChange={() => set({ status: o.value, currentJob: o.value === "graduating" ? "" : value.currentJob })}>
              <strong>{o.label}</strong> ({o.detail})
            </Choice>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold mb-2">2. {GRADUATION_DATE_PROMPT}:</legend>
        <div className="flex gap-2 max-w-sm">
          <select aria-label="Month" value={value.gradMonth} onChange={(e) => set({ gradMonth: e.target.value })} className={`flex-1 ${select}`}>
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={i + 1}>
                {m}
              </option>
            ))}
          </select>
          <select aria-label="Year" value={value.gradYear} onChange={(e) => set({ gradYear: e.target.value })} className={`w-32 ${select}`}>
            <option value="">Year</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      {value.status === "fresh_graduate" && (
        <fieldset>
          <legend className="text-sm font-semibold mb-2">3. {CURRENT_JOB_PROMPT}</legend>
          <div className="grid sm:grid-cols-2 gap-2">
            {CURRENT_JOB_OPTIONS.map((o) => (
              <Choice key={o.value} name="currentJob" checked={value.currentJob === o.value} onChange={() => set({ currentJob: o.value })}>
                {o.label}
              </Choice>
            ))}
          </div>
          {value.currentJob && (
            <button type="button" onClick={() => set({ currentJob: "" })} className="text-xs underline opacity-60 mt-2">
              Clear my answer (this item is optional)
            </button>
          )}
        </fieldset>
      )}
    </div>
  );
}
