"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, ClipboardList, Loader2, Printer } from "lucide-react";

/**
 * Shown under the results. Once the results have been on screen for a moment, it tells the
 * server that they were viewed; only then does the server accept Part IV (Appendix D, Part IV).
 */
export default function PartVGate({ viewed, completed }: { viewed: boolean; completed: boolean }) {
  const [ready, setReady] = useState(viewed);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (viewed || completed) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const mark = () => {
      fetch("/api/questionnaire/viewed", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" })
        .then((res) => {
          if (cancelled) return;
          if (res.ok) setReady(true);
          else setFailed(true);
        })
        .catch(() => !cancelled && setFailed(true));
    };
    const start = () => {
      if (document.visibilityState !== "visible") return;
      document.removeEventListener("visibilitychange", start);
      timer = setTimeout(mark, 1500);
    };
    document.addEventListener("visibilitychange", start);
    start();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", start);
    };
  }, [viewed, completed]);

  return (
    <section className="glass-card p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4">
      <span className="w-10 h-10 rounded-xl accent-bg flex items-center justify-center flex-shrink-0">
        {completed ? <CheckCircle2 size={20} className="text-emerald-600" /> : <ClipboardList size={20} className="accent-icon" />}
      </span>
      <div className="flex-1">
        {completed ? (
          <>
            <h2 className="font-semibold">You have completed Questionnaire A</h2>
            <p className="text-xs opacity-60">Thank you for taking part. Your results stay in your account.</p>
          </>
        ) : (
          <>
            <h2 className="font-semibold">Last step: Part IV. System Usability Scale</h2>
            <p className="text-xs opacity-60">Now that you have viewed your results, answer 11 short statements about the system (about 3 minutes).</p>
            {failed && (
              <p className="text-xs text-red-500 mt-1" role="alert">
                Could not reach the server. Reload this page to continue.
              </p>
            )}
          </>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <a href="/reports/result" target="_blank" rel="noopener" className="btn-secondary text-sm px-4 py-2">
          <Printer size={15} /> Printable report
        </a>
        {!completed &&
          (ready ? (
            <Link href="/assessment/usability" className="btn-primary text-sm px-5 py-2">
              Answer Part IV <ArrowRight size={15} />
            </Link>
          ) : (
            <span className="btn-primary text-sm px-5 py-2 opacity-50 cursor-wait" aria-disabled>
              <Loader2 size={15} className="animate-spin" /> Part IV
            </span>
          ))}
      </div>
    </section>
  );
}
