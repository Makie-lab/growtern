"use client";

import { FlaskConical } from "lucide-react";
import { CONSENT_BOXES, CONSENT_SECTIONS, ORDER_OF_COMPLETION, PILOT_CONSENT_BOXES, PILOT_NOTICE, STUDY_TITLE } from "@/data/study/consent";
import Choice from "./Choice";

export interface ConsentValue {
  eligibility: boolean;
  participation: boolean;
  expertReview: boolean;
}

export const NO_CONSENT: ConsentValue = { eligibility: false, participation: false, expertReview: false };

export const consentGiven = (c: ConsentValue) => c.eligibility && c.participation;

/** The Informed Consent and Data Privacy Statement with its three boxes (Appendix D). */
export default function ConsentFields({ phase, value, onChange }: { phase: "pilot" | "main"; value: ConsentValue; onChange: (v: ConsentValue) => void }) {
  const boxes = phase === "pilot" ? { ...CONSENT_BOXES, ...PILOT_CONSENT_BOXES } : CONSENT_BOXES;
  const toggle = (key: keyof ConsentValue) => onChange({ ...value, [key]: !value[key] });
  return (
    <div className="space-y-4">
      {phase === "pilot" && (
        <p className="glass-card-subtle p-3 text-xs flex gap-2 leading-relaxed border border-amber-500/30">
          <FlaskConical size={16} className="text-amber-600 flex-shrink-0" />
          {PILOT_NOTICE}
        </p>
      )}
      <p className="text-xs opacity-60">{STUDY_TITLE}</p>
      <p className="text-sm">
        <strong>Order of completion.</strong> {ORDER_OF_COMPLETION}
      </p>
      <div className="max-h-[360px] overflow-y-auto rounded-xl border border-[var(--hairline)] p-4 space-y-3 text-sm leading-relaxed" tabIndex={0}>
        <h3 className="font-semibold">Informed Consent and Data Privacy Statement</h3>
        {CONSENT_SECTIONS.map((s) => (
          <p key={s.heading}>
            <strong>{s.heading}</strong> {s.text}
          </p>
        ))}
      </div>
      <div className="space-y-2">
        <Choice type="checkbox" name="eligibility" checked={value.eligibility} onChange={() => toggle("eligibility")}>
          {boxes.eligibility}
        </Choice>
        <Choice type="checkbox" name="participation" checked={value.participation} onChange={() => toggle("participation")}>
          {boxes.participation}
        </Choice>
        <Choice type="checkbox" name="expertReview" checked={value.expertReview} onChange={() => toggle("expertReview")}>
          {boxes.expertReview}
        </Choice>
      </div>
    </div>
  );
}
