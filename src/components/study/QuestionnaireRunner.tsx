"use client";

import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, ClipboardList, FlaskConical, Loader2, Lock, Save, Send } from "lucide-react";
import {
  CONSENT_BOXES,
  CONSENT_SECTIONS,
  ORDER_OF_COMPLETION,
  PILOT_CONSENT_BOXES,
  PILOT_NOTICE,
  STUDY_TITLE,
} from "@/data/study/consent";
import { COURSE_ENTRY_LABELS, courses, PUP_GRADES, type CourseEntry } from "@/data/study/courses";
import { GENERAL_LEVELS, pathways, type CompetencyCode } from "@/data/study/pathways";
import {
  CHALLENGES,
  CURRENT_JOB_OPTIONS,
  CURRENT_JOB_PROMPT,
  GRADUATION_DATE_PROMPT,
  MONTHS,
  OTHERS_LABEL,
  PART2_DIRECTIONS,
  PART3_DIRECTIONS,
  PART4_CONFIRMATION,
  PART4_DIRECTIONS,
  PART4_NO_GRADE_NOTES,
  RESPONDENT_STATUS_OPTIONS,
  SCORING_RULE,
  STRATEGIES,
  type ChallengeCode,
  type CurrentJobPathway,
  type RespondentStatus,
  type StrategyCode,
} from "@/data/study/survey";
import type { Answers } from "@/lib/study/validate";

const STEPS = [
  { id: "consent", label: "Consent and data privacy", short: "Consent" },
  { id: "part1", label: "Part I. Demographic Profile", short: "Part I" },
  { id: "part2", label: "Part II. Challenges and Strategies", short: "Part II" },
  { id: "part3", label: "Part III. Competency Self-Assessment", short: "Part III" },
  { id: "part4", label: "Part IV. Academic Grade Intake", short: "Part IV" },
  { id: "review", label: "Review and submit", short: "Submit" },
] as const;
type StepId = (typeof STEPS)[number]["id"];

const ALL_CODES = pathways.flatMap((p) => p.competencies.map((c) => c.code));

async function put(step: string, data: unknown): Promise<string | null> {
  const res = await fetch("/api/questionnaire", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ step, data }),
  }).catch(() => null);
  if (res?.ok) return null;
  const body = res ? await res.json().catch(() => ({})) : {};
  return body.error ?? "Could not save. Check your connection and try again.";
}

function Choice({ checked, onChange, children, name, type = "radio" }: { checked: boolean; onChange: () => void; children: React.ReactNode; name: string; type?: "radio" | "checkbox" }) {
  return (
    <label className={`flex items-start gap-3 border px-3 py-2.5 cursor-pointer transition-colors text-[15px] bg-[var(--paper)] ${checked ? "border-[var(--accent)] bg-[var(--accent-wash)] shadow-[2px_2px_0_var(--accent-soft)]" : "border-[var(--hairline-strong)] hover:border-[var(--accent)]"}`}>
      <input type={type} name={name} checked={checked} onChange={onChange} className="mt-0.5 accent-[var(--accent)] w-4 h-4 flex-shrink-0" />
      <span className="leading-relaxed">{children}</span>
    </label>
  );
}

export default function QuestionnaireRunner({
  phase,
  initial,
  startAt,
}: {
  phase: "pilot" | "main";
  initial: Answers;
  startAt: number;
}) {
  const [step, setStep] = useState(startAt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [consent, setConsent] = useState({
    eligibility: initial.consent?.eligibility ?? false,
    participation: initial.consent?.participation ?? false,
    expertReview: initial.consent?.expertReview ?? false,
  });
  const [p1, setP1] = useState<{ status: RespondentStatus | ""; gradMonth: string; gradYear: string; currentJob: CurrentJobPathway | "" }>({
    status: initial.part1?.status ?? "",
    gradMonth: initial.part1 ? String(initial.part1.gradMonth) : "",
    gradYear: initial.part1 ? String(initial.part1.gradYear) : "",
    currentJob: initial.part1?.currentJob ?? "",
  });
  const [p2, setP2] = useState({
    challenges: new Set<ChallengeCode>(initial.part2?.challenges ?? []),
    challengesOther: initial.part2?.challengesOther ?? "",
    strategies: new Set<StrategyCode>(initial.part2?.strategies ?? []),
    strategiesOther: initial.part2?.strategiesOther ?? "",
  });
  const [ratings, setRatings] = useState<Partial<Record<CompetencyCode, number>>>(initial.part3 ?? {});
  const [entries, setEntries] = useState<Partial<Record<number, CourseEntry>>>(initial.part4?.entries ?? {});
  const [confirmed, setConfirmed] = useState(initial.part4?.confirmed ?? false);
  const [consentSaved, setConsentSaved] = useState(Boolean(initial.consent));

  const boxes = phase === "pilot" ? { ...CONSENT_BOXES, ...PILOT_CONSENT_BOXES } : CONSENT_BOXES;
  const rated = ALL_CODES.filter((c) => ratings[c] !== undefined).length;
  const answeredCourses = courses.filter((k) => entries[k.no] !== undefined).length;
  const years = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 2, y - 1, y, y + 1, y + 2, y + 3];
  }, []);

  const current: StepId = STEPS[step].id;
  const go = (i: number) => {
    setError(null);
    setNotice(null);
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const payload = (id: StepId): unknown => {
    switch (id) {
      case "consent":
        return consent;
      case "part1":
        return { status: p1.status, gradMonth: Number(p1.gradMonth), gradYear: Number(p1.gradYear), currentJob: p1.status === "fresh_graduate" ? p1.currentJob || null : null };
      case "part2":
        return { challenges: [...p2.challenges], challengesOther: p2.challengesOther, strategies: [...p2.strategies], strategiesOther: p2.strategiesOther };
      case "part3":
        return ratings;
      case "part4":
        return { entries, confirmed };
      default:
        return null;
    }
  };

  async function save(advance: boolean) {
    setError(null);
    setNotice(null);
    if (current === "consent" && (!consent.eligibility || !consent.participation)) {
      setError("Tick the two required boxes to take part. You may stop at any time without penalty.");
      return;
    }
    if (advance && current === "part3" && rated < ALL_CODES.length) {
      setError(`Rate all 22 competencies before you continue (${ALL_CODES.length - rated} left). You can also save your progress and come back later.`);
      return;
    }
    if (advance && current === "part4" && (answeredCourses < courses.length || !confirmed)) {
      setError(answeredCourses < courses.length ? `Answer all 17 courses (${courses.length - answeredCourses} left).` : "Tick the confirmation box.");
      return;
    }
    setSaving(true);
    const err = await put(current, payload(current));
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    if (current === "consent") setConsentSaved(true);
    if (advance) go(step + 1);
    else setNotice("Saved. You can come back to finish later.");
  }

  async function submitAll() {
    setError(null);
    if (!window.confirm("Submit Parts I to IV? After you submit, these answers can no longer be changed, and your results will be shown.")) return;
    setSaving(true);
    const res = await fetch("/api/questionnaire/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }).catch(() => null);
    if (res?.ok) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- full page load so the results are rendered fresh by the server
      window.location.href = "/assessment/result";
      return;
    }
    const body = res ? await res.json().catch(() => ({})) : {};
    setError(body.error ?? "Could not submit. Check your connection and try again.");
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      {phase === "pilot" && (
        <div className="glass-card-subtle p-4 text-xs flex gap-2 leading-relaxed border border-amber-500/30">
          <FlaskConical size={16} className="text-amber-600 flex-shrink-0" />
          <p>{PILOT_NOTICE}</p>
        </div>
      )}

      {/* Stepper */}
      <ol className="grid grid-cols-3 sm:grid-cols-6 gap-2" aria-label="Questionnaire steps">
        {STEPS.map((s, i) => {
          const done = i < step;
          const locked = i > 0 && !consentSaved;
          return (
            <li key={s.id}>
              <button
                type="button"
                disabled={locked}
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={`w-full flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition-colors ${
                  i === step ? "border-[var(--accent)] accent-bg" : "border-[var(--hairline)] hover:bg-[var(--tint)]"
                } ${locked ? "opacity-40 cursor-not-allowed" : ""}`}
              >
                {locked ? <Lock size={12} /> : done ? <CheckCircle2 size={12} className="text-emerald-600" /> : <Circle size={12} className="opacity-40" />}
                {s.short}
              </button>
            </li>
          );
        })}
      </ol>

      <section className="glass-card p-5 sm:p-8">
        <h2 className="text-xl font-bold mb-1">{STEPS[step].label}</h2>

        {current === "consent" && (
          <div className="space-y-4">
            <p className="text-xs opacity-60">{STUDY_TITLE}</p>
            <p className="text-sm">
              <strong>Order of completion.</strong> {ORDER_OF_COMPLETION}
            </p>
            <div className="max-h-[420px] overflow-y-auto rounded-xl border border-[var(--hairline)] p-4 space-y-3 text-sm leading-relaxed">
              <h3 className="font-semibold">Informed Consent and Data Privacy Statement</h3>
              {CONSENT_SECTIONS.map((s) => (
                <p key={s.heading}>
                  <strong>{s.heading}</strong> {s.text}
                </p>
              ))}
            </div>
            <div className="space-y-2">
              <Choice type="checkbox" name="eligibility" checked={consent.eligibility} onChange={() => setConsent((c) => ({ ...c, eligibility: !c.eligibility }))}>
                {boxes.eligibility}
              </Choice>
              <Choice type="checkbox" name="participation" checked={consent.participation} onChange={() => setConsent((c) => ({ ...c, participation: !c.participation }))}>
                {boxes.participation}
              </Choice>
              <Choice type="checkbox" name="expertReview" checked={consent.expertReview} onChange={() => setConsent((c) => ({ ...c, expertReview: !c.expertReview }))}>
                {boxes.expertReview}
              </Choice>
            </div>
          </div>
        )}

        {current === "part1" && (
          <div className="space-y-6">
            <fieldset>
              <legend className="text-sm font-semibold mb-2">1. Respondent status (choose one):</legend>
              <div className="space-y-2">
                {RESPONDENT_STATUS_OPTIONS.map((o) => (
                  <Choice key={o.value} name="status" checked={p1.status === o.value} onChange={() => setP1((s) => ({ ...s, status: o.value, currentJob: o.value === "graduating" ? "" : s.currentJob }))}>
                    <strong>{o.label}</strong> ({o.detail})
                  </Choice>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-semibold mb-2">2. {GRADUATION_DATE_PROMPT}:</legend>
              <div className="flex gap-2 max-w-sm">
                <select aria-label="Month" value={p1.gradMonth} onChange={(e) => setP1((s) => ({ ...s, gradMonth: e.target.value }))} className="flex-1 text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent">
                  <option value="">Month</option>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <select aria-label="Year" value={p1.gradYear} onChange={(e) => setP1((s) => ({ ...s, gradYear: e.target.value }))} className="w-32 text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent">
                  <option value="">Year</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </fieldset>
            {p1.status === "fresh_graduate" && (
              <fieldset>
                <legend className="text-sm font-semibold mb-2">3. {CURRENT_JOB_PROMPT}</legend>
                <div className="grid sm:grid-cols-2 gap-2">
                  {CURRENT_JOB_OPTIONS.map((o) => (
                    <Choice key={o.value} name="currentJob" checked={p1.currentJob === o.value} onChange={() => setP1((s) => ({ ...s, currentJob: o.value }))}>
                      {o.label}
                    </Choice>
                  ))}
                </div>
                {p1.currentJob && (
                  <button type="button" onClick={() => setP1((s) => ({ ...s, currentJob: "" }))} className="text-xs underline opacity-60 mt-2">
                    Clear my answer (this item is optional)
                  </button>
                )}
              </fieldset>
            )}
          </div>
        )}

        {current === "part2" && (
          <div className="space-y-6">
            <p className="text-sm opacity-70">
              <strong>Directions:</strong> {PART2_DIRECTIONS}
            </p>
            {([
              ["A. Challenges (Problem 1)", CHALLENGES, "challenges", "challengesOther"],
              ["B. Strategies (Problem 2)", STRATEGIES, "strategies", "strategiesOther"],
            ] as const).map(([title, items, key, otherKey]) => (
              <fieldset key={key}>
                <legend className="text-sm font-semibold mb-2">{title}</legend>
                <div className="space-y-2">
                  {items.map((item) => {
                    const set = p2[key] as Set<string>;
                    return (
                      <Choice
                        key={item.code}
                        type="checkbox"
                        name={item.code}
                        checked={set.has(item.code)}
                        onChange={() =>
                          setP2((s) => {
                            const next = new Set(s[key] as Set<string>);
                            if (next.has(item.code)) next.delete(item.code);
                            else next.add(item.code);
                            return { ...s, [key]: next };
                          })
                        }
                      >
                        <span className="font-semibold mr-1">{item.code}</span> {item.text}
                      </Choice>
                    );
                  })}
                  <label className="block text-sm">
                    <span className="opacity-70">{OTHERS_LABEL}</span>
                    <input
                      value={p2[otherKey]}
                      maxLength={300}
                      onChange={(e) => setP2((s) => ({ ...s, [otherKey]: e.target.value }))}
                      className="mt-1 w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent"
                      placeholder="Optional. Please do not write names or contact details."
                    />
                  </label>
                </div>
              </fieldset>
            ))}
          </div>
        )}

        {current === "part3" && (
          <div className="space-y-6">
            {PART3_DIRECTIONS.map((t) => (
              <p key={t} className="text-sm opacity-70">
                {t}
              </p>
            ))}
            <div className="overflow-x-auto">
              <table className="text-xs">
                <tbody>
                  {GENERAL_LEVELS.map((l, i) => (
                    <tr key={l}>
                      <td className="pr-3 py-0.5 font-bold">{i + 1}</td>
                      <td className="py-0.5 opacity-70">{l}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs font-semibold accent-text">
              {rated} of 22 rated
            </p>
            {pathways.map((p) => (
              <div key={p.id} className="space-y-3">
                <h3 className="text-base font-bold pt-2" style={{ color: p.color }}>
                  {p.name}
                </h3>
                {p.competencies.map((c) => (
                  <fieldset key={c.code} className="rounded-2xl border border-[var(--hairline)] p-4">
                    <legend className="px-1 text-sm font-semibold">
                      <span className="opacity-60 mr-1">{c.code}</span> {c.name}
                    </legend>
                    <div className="space-y-1.5 mt-1">
                      {c.levels.map((text, i) => (
                        <Choice key={i} name={c.code} checked={ratings[c.code] === i + 1} onChange={() => setRatings((r) => ({ ...r, [c.code]: i + 1 }))}>
                          <span className="font-bold mr-1">{i + 1}:</span> {text}
                        </Choice>
                      ))}
                    </div>
                  </fieldset>
                ))}
              </div>
            ))}
          </div>
        )}

        {current === "part4" && (
          <div className="space-y-5">
            <p className="text-sm opacity-70">
              <strong>Directions:</strong> {PART4_DIRECTIONS[0]}
            </p>
            <ul className="text-sm opacity-70 list-disc pl-5 space-y-1">
              {PART4_NO_GRADE_NOTES.map((n) => (
                <li key={n.label}>
                  <strong>{n.label}:</strong> {n.text}
                </li>
              ))}
            </ul>
            <p className="text-sm opacity-70">{PART4_DIRECTIONS[1]}</p>
            <div className="space-y-2">
              {courses.map((k) => (
                <div key={k.no} className="grid sm:grid-cols-[1fr_260px] gap-2 items-center rounded-xl border border-[var(--hairline)] px-3 py-2.5">
                  <div className="text-sm">
                    <span className="opacity-50 mr-1 tabular-nums">{k.no}.</span> {k.title}
                    <span className="block text-[10px] opacity-55 mt-0.5">Mapped competencies: {k.competencies.join(", ")}</span>
                  </div>
                  <select
                    aria-label={`Final grade for ${k.title}`}
                    value={entries[k.no] ?? ""}
                    onChange={(e) => setEntries((x) => ({ ...x, [k.no]: (e.target.value || undefined) as CourseEntry | undefined }))}
                    className="text-sm px-3 py-2 rounded-xl border border-[var(--hairline-strong)] bg-transparent"
                  >
                    <option value="">Choose…</option>
                    <optgroup label="Final grade">
                      {PUP_GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="No final grade">
                      <option value="not_yet">{COURSE_ENTRY_LABELS.not_yet}</option>
                      <option value="not_passed">{COURSE_ENTRY_LABELS.not_passed}</option>
                    </optgroup>
                  </select>
                </div>
              ))}
            </div>
            <Choice type="checkbox" name="confirmed" checked={confirmed} onChange={() => setConfirmed((c) => !c)}>
              {PART4_CONFIRMATION}
            </Choice>
            <details className="text-xs opacity-70">
              <summary className="cursor-pointer font-semibold">Scoring rule</summary>
              <p className="mt-2 leading-relaxed">{SCORING_RULE}</p>
            </details>
          </div>
        )}

        {current === "review" && (
          <div className="space-y-4 text-sm">
            <p className="opacity-70">Check that every part is complete. When you submit, the system computes your results right away.</p>
            <ul className="space-y-2">
              {[
                ["Consent", consentSaved],
                ["Part I. Demographic Profile", Boolean(p1.status && p1.gradMonth && p1.gradYear)],
                ["Part II. Challenges and Strategies (every box is optional)", true],
                [`Part III. Competency Self-Assessment (${rated} of 22 rated)`, rated === 22],
                [`Part IV. Academic Grade Intake (${answeredCourses} of 17 answered${confirmed ? ", confirmed" : ", not confirmed"})`, answeredCourses === 17 && confirmed],
              ].map(([label, ok]) => (
                <li key={String(label)} className="flex items-center gap-2">
                  {ok ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Circle size={16} className="text-amber-600" />}
                  {label}
                </li>
              ))}
            </ul>
            <p className="text-xs opacity-60 flex gap-1.5">
              <ClipboardList size={14} className="flex-shrink-0" /> Part V (usability) comes after you have viewed your results.
            </p>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-500 mt-5" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="text-sm text-emerald-600 mt-5">{notice}</p>}

        <div className="flex flex-wrap items-center gap-2 mt-6 pt-5 border-t border-[var(--hairline)]">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="btn-secondary text-sm px-4 py-2">
              <ArrowLeft size={15} /> Back
            </button>
          )}
          <span className="flex-1" />
          {(current === "part3" || current === "part4") && (
            <button type="button" disabled={saving} onClick={() => save(false)} className="btn-secondary text-sm px-4 py-2">
              <Save size={15} /> Save progress
            </button>
          )}
          {current !== "review" ? (
            <button type="button" disabled={saving} onClick={() => save(true)} className="btn-primary text-sm px-5 py-2">
              {saving ? <Loader2 size={15} className="animate-spin" /> : null} Save and continue <ArrowRight size={15} />
            </button>
          ) : (
            <button type="button" disabled={saving} onClick={submitAll} className="btn-primary text-sm px-5 py-2">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Submit Parts I to IV
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
