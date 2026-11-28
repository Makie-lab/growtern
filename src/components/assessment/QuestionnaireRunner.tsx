"use client";

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Loader2, Lock, Send, ShieldCheck } from "lucide-react";
import PathwayIcon from "./PathwayIcon";
import { pathwayByCode, type PathwayCode } from "@/data/assessment/pathways";
import type { Answers, Catalog, Progress } from "@/lib/questionnaire";

type Step = "consent" | "part1" | "part2" | "part3" | "part4";
const STEPS: { id: Step; label: string; short: string }[] = [
  { id: "consent", label: "Consent and data privacy", short: "Consent" },
  { id: "part1", label: "Part I. Demographic Profile", short: "I · Profile" },
  { id: "part2", label: "Part II. Challenges and Strategies", short: "II · Challenges" },
  { id: "part3", label: "Part III. Competency Self-Assessment", short: "III · Self-rating" },
  { id: "part4", label: "Part IV. Academic Grade Intake", short: "IV · Grades" },
];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const JOBS: [string, string][] = [
  ["SD", "Software Development (including web and mobile)"], ["TS", "Technical Support"], ["SA", "Systems Analysis"],
  ["DA", "Data (analytics and database)"], ["other_it", "Other IT job"], ["non_it", "Non-IT job"], ["not_working", "Not working now"],
];

const input = "w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

export default function QuestionnaireRunner({
  catalog,
  consented,
  progress,
  answers,
}: {
  catalog: Catalog;
  consented: boolean;
  progress: Progress | null;
  answers: Answers | null;
}) {
  const router = useRouter();
  const [done, setDone] = useState({
    consent: consented,
    part1: Boolean(progress?.part1_done),
    part2: Boolean(progress?.part2_done),
    part3: Boolean(progress?.part3_done),
    part4: Boolean(progress?.part4_done),
  });
  const firstOpen = (STEPS.find((s) => !done[s.id])?.id ?? "part4") as Step;
  const [step, setStep] = useState<Step>(firstOpen);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Answers (start from what is already saved in the database).
  const [consent, setConsent] = useState({ eligible: consented, participate: consented, expertReview: answers?.expertReview ?? false });
  const [p1, setP1] = useState({
    status: answers?.status ?? "",
    gradMonth: answers?.gradMonth ? String(answers.gradMonth) : "",
    gradYear: answers?.gradYear ? String(answers.gradYear) : "",
    job: answers?.job ?? "",
  });
  const [items, setItems] = useState<string[]>(answers?.items ?? []);
  const [otherC, setOtherC] = useState({ on: Boolean(answers?.otherChallenge), text: answers?.otherChallenge ?? "" });
  const [otherS, setOtherS] = useState({ on: Boolean(answers?.otherStrategy), text: answers?.otherStrategy ?? "" });
  const [ratings, setRatings] = useState<Record<string, number>>(answers?.ratings ?? {});
  const [grades, setGrades] = useState<Record<string, string>>(answers?.grades ?? {});
  const [confirmed, setConfirmed] = useState(answers?.confirmed ?? false);

  const byPathway = useMemo(() => {
    const groups: Record<string, typeof catalog.competencies> = {};
    for (const c of catalog.competencies) (groups[c.pathway_code] ??= []).push(c);
    return groups;
  }, [catalog.competencies]);

  const rated = catalog.competencies.filter((c) => ratings[c.code]).length;
  const graded = catalog.courses.filter((c) => grades[String(c.course_no)]).length;
  const doneCount = Object.values(done).filter(Boolean).length;
  const index = STEPS.findIndex((s) => s.id === step);
  const canOpen = (s: Step) => {
    const i = STEPS.findIndex((x) => x.id === s);
    return i === 0 || STEPS.slice(0, i).every((x) => done[x.id]);
  };

  async function save(stepId: Step, data: Record<string, unknown>) {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/questionnaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: stepId === "consent" ? "consent" : stepId, data }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(body.error ?? "Could not save. Try again.");
      return null;
    }
    return body;
  }

  async function next() {
    let data: Record<string, unknown> = {};
    if (step === "consent") data = consent;
    if (step === "part1") data = { ...p1, gradMonth: Number(p1.gradMonth), gradYear: Number(p1.gradYear) };
    if (step === "part2") data = { items, otherChallenge: otherC.on ? otherC.text : "", otherStrategy: otherS.on ? otherS.text : "" };
    if (step === "part3") data = { ratings };
    if (step === "part4") {
      setConfirmOpen(true);
      return;
    }
    const ok = await save(step, data);
    if (!ok) return;
    setDone((d) => ({ ...d, [step]: true }));
    setStep(STEPS[index + 1].id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit() {
    const ok = await save("part4", { grades, confirmed, submit: true });
    setConfirmOpen(false);
    if (ok?.assessmentId) router.push(`/assessment/result/${ok.assessmentId}`);
  }

  return (
    <div className="space-y-6">
      {/* Sticky progress header */}
      <div className="glass-card p-4 sticky top-14 lg:top-4 z-30">
        <div className="flex items-center justify-between gap-3 mb-3">
          <p className="text-sm font-semibold">{STEPS[index].label}</p>
          <p className="text-xs opacity-60 tabular-nums">{doneCount}/{STEPS.length} parts saved</p>
        </div>
        <div className="h-1.5 rounded-full bg-[var(--tint)] overflow-hidden mb-3">
          <div className="h-full rounded-full bg-[var(--accent)] transition-all" style={{ width: `${(doneCount / STEPS.length) * 100}%` }} />
        </div>
        <div className="flex gap-2 overflow-x-auto no-scrollbar" role="tablist">
          {STEPS.map((s) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={s.id === step}
              disabled={!canOpen(s.id)}
              onClick={() => setStep(s.id)}
              className={`chip whitespace-nowrap disabled:opacity-40 ${s.id === step ? "chip--active" : ""}`}
            >
              {done[s.id] ? <CheckCircle2 size={12} className="inline -mt-0.5 mr-1 text-emerald-600" /> : !canOpen(s.id) && <Lock size={11} className="inline -mt-0.5 mr-1" />}
              {s.short}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="glass-card p-4 text-sm text-red-500" role="alert">{error}</p>}

      {step === "consent" && <ConsentStep value={consent} onChange={setConsent} locked={consented} />}

      {step === "part1" && (
        <section className="glass-card p-5 sm:p-6 space-y-5">
          <fieldset>
            <legend className="text-sm font-semibold mb-2">1. Respondent status (choose one)</legend>
            <div className="grid sm:grid-cols-2 gap-2">
              {[["graduating", "BSIT Graduating Student", "4th-year BSIT student enrolled this academic year"],
                ["fresh_graduate", "BSIT Fresh Graduate", "graduated within the last 12 months"]].map(([v, title, sub]) => (
                <button key={v} type="button" role="radio" aria-checked={p1.status === v}
                  onClick={() => setP1({ ...p1, status: v, job: v === "graduating" ? "" : p1.job })}
                  className={`test-option ${p1.status === v ? "test-option--picked" : ""}`}>
                  <span className="test-option-letter">{p1.status === v ? "✓" : ""}</span>
                  <span><span className="block font-semibold">{title}</span><span className="text-xs opacity-60">{sub}</span></span>
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="text-sm font-semibold mb-1">2. Graduation date (month and year)</legend>
            <p className="text-xs opacity-55 mb-2">Expected if you are a BSIT Graduating Student, actual if you are a BSIT Fresh Graduate.</p>
            <div className="grid grid-cols-2 gap-3 max-w-md">
              <select className={input} value={p1.gradMonth} onChange={(e) => setP1({ ...p1, gradMonth: e.target.value })} aria-label="Month">
                <option value="">Month</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </select>
              <input className={input} type="number" min={2020} max={2035} placeholder="Year" value={p1.gradYear}
                onChange={(e) => setP1({ ...p1, gradYear: e.target.value })} aria-label="Year" />
            </div>
          </fieldset>
          {p1.status === "fresh_graduate" && (
            <fieldset>
              <legend className="text-sm font-semibold mb-1">3. Optional: Which pathway is your current job in?</legend>
              <p className="text-xs opacity-55 mb-2">For BSIT Fresh Graduates only. Do not write your job title or employer.</p>
              <select className={`${input} max-w-md`} value={p1.job} onChange={(e) => setP1({ ...p1, job: e.target.value })}>
                <option value="">(no answer)</option>
                {JOBS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </fieldset>
          )}
        </section>
      )}

      {step === "part2" && (
        <section className="space-y-4">
          <p className="text-sm opacity-65">
            Check the box beside each statement that applies to you. Check all that apply. Leave the box blank if the statement does not
            apply to you. If your answer is not listed, write it in the &ldquo;Others&rdquo; row.
          </p>
          {(["challenge", "strategy"] as const).map((type) => {
            const other = type === "challenge" ? otherC : otherS;
            const setOther = type === "challenge" ? setOtherC : setOtherS;
            return (
              <div key={type} className="glass-card p-5 sm:p-6">
                <h2 className="font-semibold mb-3">{type === "challenge" ? "A. Challenges" : "B. Strategies"}</h2>
                <ul className="space-y-2">
                  {catalog.survey.filter((s) => s.item_type === type).map((s) => {
                    const on = items.includes(s.item_code);
                    return (
                      <li key={s.item_code}>
                        <button type="button" role="checkbox" aria-checked={on}
                          onClick={() => setItems(on ? items.filter((i) => i !== s.item_code) : [...items, s.item_code])}
                          className={`test-option ${on ? "test-option--picked" : ""}`}>
                          <span className="test-option-letter">{on ? "✓" : s.item_code}</span>
                          <span>{s.statement}</span>
                        </button>
                      </li>
                    );
                  })}
                  <li className="flex flex-col sm:flex-row gap-2">
                    <button type="button" role="checkbox" aria-checked={other.on} onClick={() => setOther({ ...other, on: !other.on })}
                      className={`test-option sm:w-48 ${other.on ? "test-option--picked" : ""}`}>
                      <span className="test-option-letter">{other.on ? "✓" : "+"}</span><span>Others</span>
                    </button>
                    {other.on && (
                      <input className={input} maxLength={300} placeholder="Write your answer" value={other.text}
                        onChange={(e) => setOther({ on: true, text: e.target.value })} />
                    )}
                  </li>
                </ul>
              </div>
            );
          })}
        </section>
      )}

      {step === "part3" && (
        <section className="space-y-5">
          <div className="glass-card p-5">
            <p className="text-sm opacity-70 mb-3">
              For each competency, read the five level descriptions and choose the one that best describes you now. Answer honestly. Your
              answers are not graded, and a realistic rating gives you a more useful recommendation. All 22 competencies use the same five
              levels. If the general level and the specific description seem different, follow the specific description.
            </p>
            <ol className="grid sm:grid-cols-5 gap-2 text-[11px]">
              {catalog.scale.map((l) => (
                <li key={l.level} className="rounded-xl bg-[var(--tint)] px-3 py-2"><b>{l.level}</b> · {l.meaning}</li>
              ))}
            </ol>
            <p className="text-xs opacity-60 mt-3 tabular-nums">{rated} of {catalog.competencies.length} rated</p>
          </div>
          {Object.entries(byPathway).map(([code, comps]) => {
            const p = pathwayByCode[code as PathwayCode];
            return (
              <div key={code} className="space-y-3">
                <h2 className="font-semibold flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${p.color}1f`, color: p.color }}>
                    <PathwayIcon icon={p.icon} size={16} />
                  </span>
                  {p.name}
                </h2>
                {comps.map((c) => (
                  <article key={c.code} className="glass-card p-5 sm:p-6">
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <span className="px-2 py-0.5 rounded-full bg-[var(--tint)] text-[11px] font-semibold">{c.code}</span>
                      <h3 className="font-semibold">{c.name}</h3>
                    </div>
                    <div className="space-y-2" role="radiogroup" aria-label={c.name}>
                      {[1, 2, 3, 4, 5].map((lv) => (
                        <button key={lv} type="button" role="radio" aria-checked={ratings[c.code] === lv}
                          onClick={() => setRatings({ ...ratings, [c.code]: lv })}
                          className={`test-option ${ratings[c.code] === lv ? "test-option--picked" : ""}`}>
                          <span className="test-option-letter">{lv}</span>
                          <span>{c.levels[lv]}</span>
                        </button>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            );
          })}
        </section>
      )}

      {step === "part4" && (
        <section className="glass-card p-5 sm:p-6 space-y-4">
          <div className="text-sm opacity-75 space-y-2">
            <p>Enter your final grade in each listed course that you completed up to the end of the previous semester, using the PUP grading
              system. If a course has no final grade, choose one of the two options instead:</p>
            <ul className="list-disc pl-5 text-xs space-y-1">
              <li><b>Not yet taken or in progress</b>: the course is still ahead in your program, or you are taking it this semester. It is not counted as a weakness.</li>
              <li><b>Did not pass or not taken</b>: you took the course but did not pass it, or you did not take it and will not take it (for example, an elective you did not choose).</li>
            </ul>
            <p className="text-xs">Copy each grade from your official grade record (for example, the PUP Student Information System). Do not guess a grade.
              The course titles follow the PUPQC BSIT curriculum (2022 onward).</p>
          </div>
          <div className="overflow-x-auto -mx-1">
            <table className="w-full text-xs min-w-[620px]">
              <thead>
                <tr className="text-left opacity-50 border-b border-[var(--hairline)]">
                  <th className="py-2 px-1 font-medium">No.</th><th className="py-2 px-1 font-medium">Course</th>
                  <th className="py-2 px-1 font-medium">Mapped competencies</th><th className="py-2 px-1 font-medium w-56">Final grade</th>
                </tr>
              </thead>
              <tbody>
                {catalog.courses.map((c) => (
                  <tr key={c.course_no} className="border-b border-[var(--hairline)] last:border-0">
                    <td className="py-2 px-1 tabular-nums">{c.course_no}</td>
                    <td className="py-2 px-1"><span className="font-medium">{c.course_code}</span> {c.title}</td>
                    <td className="py-2 px-1 opacity-60">{c.mapped_competencies}</td>
                    <td className="py-2 px-1">
                      <select className={`${input} py-1.5`} value={grades[String(c.course_no)] ?? ""} aria-label={`Grade for ${c.title}`}
                        onChange={(e) => setGrades({ ...grades, [String(c.course_no)]: e.target.value })}>
                        <option value="">Choose</option>
                        {catalog.grades.map((g) => <option key={g} value={g}>{g}</option>)}
                        <option value="not_yet">Not yet taken or in progress</option>
                        <option value="not_passed">Did not pass or not taken</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-1 accent-[var(--accent)]" />
            <span>I copied my grades from my official grade record. <i className="opacity-60">(required)</i></span>
          </label>
          <p className="text-xs opacity-60">{graded} of {catalog.courses.length} courses answered. When you submit, the system computes your results.
            Parts I to IV can no longer be changed after this.</p>
        </section>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between gap-3">
        <button type="button" className="btn-secondary text-sm" disabled={index === 0 || saving} onClick={() => setStep(STEPS[index - 1].id)}>
          <ArrowLeft size={16} /> Back
        </button>
        <button type="button" className="btn-primary text-sm" disabled={saving} onClick={next}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : step === "part4" ? <Send size={16} /> : <ArrowRight size={16} />}
          {step === "consent" ? "Agree and continue" : step === "part4" ? "Submit and see my results" : "Save and continue"}
        </button>
      </div>

      {confirmOpen && typeof document !== "undefined" && createPortal(
        <div className="fixed inset-0 z-[200] bg-black/40 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="glass-card rounded-3xl p-6 max-w-md w-full space-y-4">
            <h2 className="text-lg font-bold">Submit Parts I to IV?</h2>
            <div className="grid grid-cols-3 gap-3 text-center">
              {[["Self-ratings", `${rated}/${catalog.competencies.length}`], ["Courses", `${graded}/${catalog.courses.length}`], ["Confirmed", confirmed ? "Yes" : "No"]].map(([l, v]) => (
                <div key={l} className="rounded-xl bg-[var(--tint)] p-3">
                  <p className="text-lg font-bold tabular-nums">{v}</p>
                  <p className="text-[10px] opacity-55">{l}</p>
                </div>
              ))}
            </div>
            <p className="text-xs opacity-65">Your answers are scored with the stored AHP weights and can no longer be changed. Your results open next.</p>
            {error && <p className="text-xs text-red-500">{error}</p>}
            <div className="flex justify-end gap-2">
              <button className="btn-secondary text-sm" onClick={() => setConfirmOpen(false)} disabled={saving}>Review answers</button>
              <button className="btn-primary text-sm" onClick={submit} disabled={saving}>
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Submit
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

function ConsentStep({
  value,
  onChange,
  locked,
}: {
  value: { eligible: boolean; participate: boolean; expertReview: boolean };
  onChange: (v: { eligible: boolean; participate: boolean; expertReview: boolean }) => void;
  locked: boolean;
}) {
  const box = (key: "eligible" | "participate" | "expertReview", text: React.ReactNode, disabled = false) => (
    <label className={`test-option cursor-pointer ${value[key] ? "test-option--picked" : ""}`}>
      <input type="checkbox" className="mt-1 accent-[var(--accent)]" checked={value[key]} disabled={disabled}
        onChange={(e) => onChange({ ...value, [key]: e.target.checked })} />
      <span>{text}</span>
    </label>
  );
  return (
    <section className="space-y-4">
      <div className="glass-card p-5 sm:p-6 text-sm leading-relaxed space-y-3">
        <h2 className="font-semibold flex items-center gap-2"><ShieldCheck size={16} /> Informed Consent and Data Privacy Statement</h2>
        <p><b>Order of completion.</b> Answer Parts I to IV first. When you submit Part IV, the system generates your results. View your readiness
          ranking, match scores, requirement fit scores, competency gaps, and the learning resources linked to your gaps. Only after you have viewed
          your results, answer Part V (System Usability Scale and one additional item).</p>
        <p><b>Purpose of the study.</b> You are invited to take part in a study by BSIT students of the Polytechnic University of the Philippines
          Quezon City (PUPQC). The study develops and evaluates a web-based system that ranks four IT career pathways (Software Development,
          Technical Support, Systems Analysis, and Data) based on competency self-ratings and academic grades. It also shows free learning resources
          linked to your largest competency gaps. The study also describes the challenges and strategies of BSIT students and graduates in choosing
          a pathway. Your data are used only for this purpose.</p>
        <p><b>Who may take part.</b> 4th-year BSIT students of PUPQC enrolled this academic year (BSIT Graduating Students) and BSIT graduates of
          PUPQC who graduated within the last 12 months (BSIT Fresh Graduates).</p>
        <p><b>Data collected.</b> Your respondent status, expected or actual graduation date, and, if you are a BSIT Fresh Graduate and choose to
          answer, the pathway of your current job (Part I); your answers on career challenges and strategies (Part II); your competency self-ratings
          (Part III); your final grades in the listed BSIT courses (Part IV); your usability ratings of the system and your answer to one item on
          whether the results told you what to do next (Part V); and the details needed for your system account. You are not asked for your student
          number. The system does not record which learning resources you open. The questionnaire takes about 30 to 40 minutes, including the time
          to view your results.</p>
        <p><b>Voluntary participation.</b> Taking part is voluntary. You may stop at any time without penalty. For BSIT Graduating Students, taking
          part is not a course requirement and has no effect on your grades or class standing. Your professors only announce the study, and they
          will not know whether you took part.</p>
        <p><b>Who has access.</b> Only the researchers can access your individual responses. Your data in the system are pseudonymized, not
          anonymous: your answers are stored in encrypted form and linked to a random identifier (UUID), and your account details are stored
          separately from your answers. Because the researchers can link the UUID to your account, your data can still be traced to you, and they
          are protected as personal data. Only the profile cards shown to field experts are anonymized: if you agree to the optional expert review,
          field experts see only a card with a short code (such as P07), your respondent status, your course grades, and your self-ratings. They
          do not see your name, e-mail address, student number, or UUID. Results are reported only in summary form.</p>
        <p><b>How long the data are kept.</b> Your data are kept until the study is completed, and are then deleted from the system and from the
          research files.</p>
        <p><b>Your rights.</b> Under the Data Privacy Act of 2012 (Republic Act No. 10173), you have the right to be informed about how your data
          are processed, to access your data, to have incorrect data corrected, and to withdraw your consent and have your responses removed before
          data analysis. You may also object to the processing of your data and file a complaint with the National Privacy Commission.</p>
        <p><b>Contact.</b> For questions, to exercise your rights, or to withdraw, e-mail the research team through the team lead, Kendall Xavier R.
          Solis, at kendall.x.r.solis@gmail.com. For data protection concerns, you may also contact the Data Protection Officer of the Polytechnic
          University of the Philippines.</p>
      </div>
      <div className="glass-card p-5 sm:p-6 space-y-2">
        {box("eligible", <>I confirm that I am either (a) a 4th-year BSIT student of PUP Quezon City enrolled this academic year, or (b) a BSIT graduate
          of PUP Quezon City who graduated within the last 12 months. <i className="opacity-60">(required)</i></>, locked)}
        {box("participate", <>I have read this statement and I agree to take part in the study. <i className="opacity-60">(required)</i></>, locked)}
        {box("expertReview", <>I agree that my anonymized profile may be reviewed by field experts. <i className="opacity-60">(optional; you may take
          part even if you leave this box unchecked)</i></>)}
      </div>
    </section>
  );
}
