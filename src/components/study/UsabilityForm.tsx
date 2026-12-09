"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import { ITEM_11, LIKERT_LABELS, PART5_DIRECTIONS, PART5_SOURCE, SUS_ITEMS } from "@/data/study/survey";

function Likert({ name, value, onChange }: { name: string; value: number | undefined; onChange: (v: number) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1.5 mt-2" role="radiogroup">
      {LIKERT_LABELS.map((label, i) => {
        const v = i + 1;
        const checked = value === v;
        return (
          <label
            key={v}
            className={`flex flex-col items-center gap-1 rounded-xl border px-1 py-2 cursor-pointer text-center transition-colors ${
              checked ? "border-[var(--accent)] bg-[var(--accent-wash)] shadow-[2px_2px_0_var(--accent-soft)]" : "border-[var(--hairline-strong)] bg-[var(--paper)] hover:border-[var(--accent)]"
            }`}
          >
            <input type="radio" name={name} value={v} checked={checked} onChange={() => onChange(v)} className="accent-[var(--accent)] w-4 h-4" aria-label={`${v}: ${label}`} />
            <span className="text-sm font-bold tabular-nums">{v}</span>
            <span className="text-[9px] sm:text-[10px] leading-tight opacity-60">{label}</span>
          </label>
        );
      })}
    </div>
  );
}

/** Part V: the 10 SUS items and item 11 (Appendix D). */
export default function UsabilityForm() {
  const [sus, setSus] = useState<(number | undefined)[]>(Array(10).fill(undefined));
  const [item11, setItem11] = useState<number | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const answered = sus.filter((v) => v !== undefined).length + (item11 ? 1 : 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (answered < 11) {
      setError(`Answer all 11 statements (${11 - answered} left).`);
      return;
    }
    setSaving(true);
    const res = await fetch("/api/questionnaire/usability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sus, item11 }),
    }).catch(() => null);
    setSaving(false);
    if (res?.ok) {
      setDone(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const body = res ? await res.json().catch(() => ({})) : {};
    setError(body.error ?? "Could not save. Check your connection and try again.");
  }

  if (done) {
    return (
      <section className="glass-card p-8 text-center">
        <CheckCircle2 size={36} className="mx-auto mb-3 text-emerald-600" />
        <h2 className="text-xl font-bold mb-1">Thank you!</h2>
        <p className="text-sm opacity-65 mb-6">You have completed Questionnaire A. Your results stay in your account.</p>
        <div className="flex flex-wrap gap-2 justify-center">
          <Link href="/assessment/result" className="btn-secondary text-sm px-5 py-2">
            View my results
          </Link>
          <Link href="/dashboard" className="btn-primary text-sm px-5 py-2">
            My account
          </Link>
        </div>
      </section>
    );
  }

  return (
    <form onSubmit={submit} className="glass-card p-5 sm:p-8 space-y-6">
      <div className="space-y-2 text-sm">
        <p className="opacity-70">
          <strong>Directions:</strong> {PART5_DIRECTIONS}
        </p>
        <p className="text-xs opacity-55">{PART5_SOURCE}</p>
      </div>

      <ol className="space-y-5">
        {SUS_ITEMS.map((text, i) => (
          <li key={text}>
            <fieldset>
              <legend className="text-sm font-medium">
                <span className="opacity-50 mr-1 tabular-nums">{i + 1}.</span> {text}
              </legend>
              <Likert name={`sus${i + 1}`} value={sus[i]} onChange={(v) => setSus((s) => s.map((x, j) => (j === i ? v : x)))} />
            </fieldset>
          </li>
        ))}
        <li className="pt-4 border-t border-[var(--hairline)]">
          <fieldset>
            <legend className="text-sm font-medium">
              <span className="opacity-50 mr-1 tabular-nums">11.</span> {ITEM_11}
            </legend>
            <Likert name="item11" value={item11} onChange={setItem11} />
          </fieldset>
        </li>
      </ol>

      {error && (
        <p className="text-sm text-red-500" role="alert">
          {error}
        </p>
      )}
      <div className="flex items-center gap-3 pt-4 border-t border-[var(--hairline)]">
        <span className="text-xs opacity-55 flex-1">{answered} of 11 answered</span>
        <button type="submit" disabled={saving} className="btn-primary text-sm px-5 py-2 disabled:opacity-50">
          {saving ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Submit Part V
        </button>
      </div>
    </form>
  );
}
