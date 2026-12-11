"use client";

import { useState } from "react";
import { Loader2, Mail } from "lucide-react";

export default function ResendVerification() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  async function resend() {
    setState("sending");
    const res = await fetch("/api/auth/resend-verification", { method: "POST" });
    if (res.ok) return setState("sent");
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Could not send");
    setState("error");
  }

  return (
    <div className="space-y-2">
      {state === "sent" ? (
        <p className="text-xs text-emerald-600">A new link is on its way.</p>
      ) : (
        <button type="button" onClick={resend} disabled={state === "sending"} className="btn-secondary text-xs px-3 py-2 inline-flex items-center gap-2">
          {state === "sending" ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />} Resend verification email
        </button>
      )}
      {state === "error" && <p className="text-[11px] text-red-500">{error}</p>}
      {process.env.NODE_ENV !== "production" && (
        <p className="text-[11px] opacity-55">
          Running locally? Emails arrive in the <a href="/dev/mailbox" className="underline">local mailbox</a>.
        </p>
      )}
    </div>
  );
}
