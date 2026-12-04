"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, ClipboardList, FlaskConical, Loader2, Pencil, Save, Send, UserRound } from "lucide-react";
import { PILOT_NOTICE } from "@/data/study/consent";
import { COURSE_ENTRY_LABELS, courses, PUP_GRADES, type CourseEntry } from "@/data/study/courses";
import { GENERAL_LEVELS, pathways, type CompetencyCode } from "@/data/study/pathways";
import {
  CURRENT_JOB_OPTIONS,
  GRADE_CONFIRMATION,
  GRADE_INTAKE_DIRECTIONS,
  GRADE_NO_GRADE_NOTES,
  MONTHS,
  PART_SHORT,
  PART_TITLES,
  RESPONDENT_STATUS_OPTIONS,
  SCORING_RULE,
  SELF_ASSESSMENT_DIRECTIONS,
} from "@/data/study/survey";
import type { Answers } from "@/lib/study/validate";
import Choice from "./Choice";
import ProfileFields, { profilePayload, profileProblem, profileValue, type ProfileValue } from "./ProfileFields";

/** The test: Part II (grades), then Part III (self-ratings). Part I was given with the account. */
const STEPS = [
  { id: "grades", label: PART_TITLES.grades, short: PART_SHORT.grades },
  { id: "selfRatings", label: PART_TITLES.selfAssessment, short: PART_SHORT.selfAssessment },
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

function profileSummary(p: ProfileValue): string {
  const status = RESPONDENT_STATUS_OPTIONS.find((o) => o.value === p.status)?.label ?? "";
  const date = p.gradMonth && p.gradYear ? `${MONTHS[Number(p.gradMonth) - 1]} ${p.gradYear}` : "";
  const job = p.status === "fresh_graduate" && p.currentJob ? CURRENT_JOB_OPTIONS.find((o) => o.value === p.currentJob)?.label : null;
  return [status, date && `${p.status === "fresh_graduate" ? "graduated" : "graduating"} ${date}`, job && `current job: ${job}`].filter(Boolean).join(" · ");
}

/** Part I as given with the account; it can be corrected until the answers are submitted. */
function ProfileCard({ initial }: { initial: ProfileValue }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    const problem = profileProblem(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    const err = await put("profile", profilePayload(draft));
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    setSaved(draft);
    setEditing(false);
  }

  return (
    <section className="glass-card-subtle p-4 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <UserRound size={16} className="opacity-60" />
        <span className="font-semibold">{PART_TITLES.profile}</span>
        <CheckCircle2 size={14} className="text-emerald-600" aria-label="saved" />
        {!editing && <span className="opacity-70">{profileSummary(saved)}</span>}
        <span className="flex-1" />
        {!editing && (
          <button type="button" onClick={() => setEditing(true)} className="text-xs underline opacity-70 inline-flex items-center gap-1">
            <Pencil size={12} /> Correct Part I
          </button>
        )}
      </div>
      {editing && (
        <div className="mt-4 space-y-4">
          <ProfileFields value={draft} onChange={setDraft} />
          {error && (
            <p className="text-sm text-red-500" role="alert">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button type="button" disabled={saving} onClick={save} className="btn-primary text-sm px-4 py-2">
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save Part I
            </button>
            <button
              type="button"
              onClick={() => {
                setDraft(saved);
                setEditing(false);
                setError(null);
              }}
              className="btn-secondary text-sm px-4 py-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function QuestionnaireRunner({ phase, initial, startAt }: { phase: "pilot" | "main"; initial: Answers; startAt: number }) {
  const [step, setStep] = useState(startAt);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [entries, setEntries] = useState<Partial<Record<number, CourseEntry>>>(initial.grades?.entries ?? {});
  const [confirmed, setConfirmed] = useState(initial.grades?.confirmed ?? false);
  const [ratings, setRatings] = useState<Partial<Record<CompetencyCode, number>>>(initial.selfRatings ?? {});

  const rated = ALL_CODES.filter((c) => ratings[c] !== undefined).length;
  const answeredCourses = courses.filter((k) => entries[k.no] !== undefined).length;
  const gradesDone = answeredCourses === courses.length && confirmed;

  const current: StepId = STEPS[step].id;
  const go = (i: number) => {
    setError(null);
    setNotice(null);
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  async function save(advance: boolean) {
    setError(null);
    setNotice(null);
    if (advance && current === "grades" && !gradesDone) {
      setError(
        answeredCourses < courses.length
          ? `Answer all 17 courses (${courses.length - answeredCourses} left). You can also save your progress and come back later.`
          : "Tick the confirmation box.",
      );
      return;
    }
    if (advance && current === "selfRatings" && rated < ALL_CODES.length) {
      setError(`Rate all 22 competencies before you continue (${ALL_CODES.length - rated} left). You can also save your progress and come back later.`);
      return;
    }
    setSaving(true);
    const err = await put(current, current === "grades" ? { entries, confirmed } : ratings);
    setSaving(false);
    if (err) {
      setError(err);
      return;
    }
    if (advance) go(step + 1);
    else setNotice("Saved. You can come back to finish later.");
  }

  async function submitAll() {
    setError(null);
    if (!window.confirm("Submit Parts I to III? After you submit, these answers can no longer be changed, and your results will be shown.")) return;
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

      <ProfileCard initial={profileValue(initial.profile)} />

      {/* Stepper */}
      <ol className="grid grid-cols-3 gap-2" aria-label="Questionnaire steps">
        {STEPS.map((s, i) => {
          const done = i < step;
          return (
            <li key={s.id}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === step ? "step" : undefined}
                className={`w-full flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition-colors ${
                  i === step ? "border-[var(--accent)] accent-bg" : "border-[var(--hairline)] hover:bg-[var(--tint)]"
                }`}
              >
                {done ? <CheckCircle2 size={12} className="text-emerald-600" /> : <Circle size={12} className="opacity-40" />}
                {s.short}
              </button>
            </li>
          );
        })}
      </ol>

      <section className="glass-card p-5 sm:p-8">
        <h2 className="text-xl font-bold mb-1">{STEPS[step].label}</h2>

        {current === "grades" && (
          <div className="space-y-5">
            <p className="text-sm opacity-70">
              <strong>Directions:</strong> {GRADE_INTAKE_DIRECTIONS[0]}
            </p>
            <ul className="text-sm opacity-70 list-disc pl-5 space-y-1">
              {GRADE_NO_GRADE_NOTES.map((n) => (
                <li key={n.label}>
                  <strong>{n.label}:</strong> {n.text}
                </li>
              ))}
            </ul>
            <p className="text-sm opacity-70">{GRADE_INTAKE_DIRECTIONS[1]}</p>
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
              {GRADE_CONFIRMATION}
            </Choice>
            <details className="text-xs opacity-70">
              <summary className="cursor-pointer font-semibold">Scoring rule</summary>
              <p className="mt-2 leading-relaxed">{SCORING_RULE}</p>
            </details>
          </div>
        )}

        {current === "selfRatings" && (
          <div className="space-y-6">
            {SELF_ASSESSMENT_DIRECTIONS.map((t) => (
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
            <p className="text-xs font-semibold accent-text">{rated} of 22 rated</p>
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

        {current === "review" && (
          <div className="space-y-4 text-sm">
            <p className="opacity-70">Check that every part is complete. When you submit, the system computes your results right away.</p>
            <ul className="space-y-2">
              {[
                [`${PART_TITLES.profile} (with your account)`, Boolean(initial.profile)],
                [`${PART_TITLES.grades} (${answeredCourses} of 17 answered${confirmed ? ", confirmed" : ", not confirmed"})`, gradesDone],
                [`${PART_TITLES.selfAssessment} (${rated} of 22 rated)`, rated === 22],
              ].map(([label, ok]) => (
                <li key={String(label)} className="flex items-center gap-2">
                  {ok ? <CheckCircle2 size={16} className="text-emerald-600" /> : <Circle size={16} className="text-amber-600" />}
                  {label}
                </li>
              ))}
            </ul>
            <p className="text-xs opacity-60 flex gap-1.5">
              <ClipboardList size={14} className="flex-shrink-0" /> {PART_SHORT.usability} (usability) comes after you have viewed your results.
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
          {current !== "review" && (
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
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Submit Parts I to III
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
