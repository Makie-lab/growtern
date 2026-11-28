"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Send } from "lucide-react";
import type { SusItem } from "@/lib/questionnaire";

const LABELS = ["Strongly disagree", "Disagree", "Neutral", "Agree", "Strongly agree"];

/** Part V: the ten SUS items and the additional item 11, answered after the results were viewed. */
export default function SusForm({ items, initial, done }: { items: SusItem[]; initial: Record<string, number>; done: boolean }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<Record<string, number>>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(done);

  async function submit() {
    setSaving(true);
    setError(null);
    const res = await fetch("/api/questionnaire", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ step: "part5", data: { sus: answers } }),
    });
    const body = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) return setError(body.error ?? "Could not save.");
    setSaved(true);
    router.refresh();
  }

  if (saved) {
    return (
      <section className="glass-card p-6 text-center">
        <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-600" />
        <h2 className="font-semibold">Thank you. You have completed every part of the questionnaire.</h2>
        <p className="text-xs opacity-60 mt-1">You may print your results or close this page.</p>
      </section>
    );
  }

  const row = (it: SusItem) => (
    <li key={it.item_no} className="glass-card p-4 sm:p-5">
      <p className="text-sm mb-3"><span className="opacity-50 tabular-nums mr-2">{it.item_no}.</span>{it.statement}</p>
      <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label={it.statement}>
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} type="button" role="radio" aria-checked={answers[it.item_no] === v} title={LABELS[v - 1]}
            onClick={() => setAnswers({ ...answers, [it.item_no]: v })}
            className={`test-option justify-center flex-col items-center text-center px-1 ${answers[it.item_no] === v ? "test-option--picked" : ""}`}>
            <span className="test-option-letter">{v}</span>
            <span className="text-[10px] opacity-60 leading-tight hidden sm:block">{LABELS[v - 1]}</span>
          </button>
        ))}
      </div>
    </li>
  );

  return (
    <section className="space-y-4" id="part5">
      <div>
        <h2 className="text-lg font-bold mb-1">Part V. System Usability Scale (SUS) and Additional Item</h2>
        <p className="text-sm opacity-60">Now that you have viewed your results, choose how much you agree with each statement. 1 = Strongly Disagree to 5 = Strongly Agree.</p>
      </div>
      <ol className="space-y-3">{items.filter((i) => i.is_sus).map(row)}</ol>
      <p className="text-xs font-semibold opacity-60">Additional item</p>
      <ol className="space-y-3">{items.filter((i) => !i.is_sus).map(row)}</ol>
      {error && <p className="text-sm text-red-500" role="alert">{error}</p>}
      <button className="btn-primary text-sm" onClick={submit} disabled={saving || Object.keys(answers).length < items.length}>
        {saving ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />} Submit Part V
      </button>
    </section>
  );
}
