"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

export default function VerifyEmailForm({ token, needsPassword }: { token: string; needsPassword: boolean }) {
  const [password, setPassword] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done">("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setState("loading");
    setError(null);
    const res = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(needsPassword ? { token, password } : { token }),
    });
    if (res.ok) {
      setState("done");
      setTimeout(() => (window.location.href = "/dashboard"), 900);
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Verification failed");
    setState("idle");
  }

  if (state === "done") {
    return (
      <p className="glass-card p-6 text-sm flex items-center gap-2">
        <CheckCircle2 size={18} className="text-emerald-600" /> Email confirmed. Taking you to your account…
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="glass-card p-6 w-full max-w-sm space-y-4">
      <p className="text-sm">
        {needsPassword
          ? "Choose a password to claim your earlier Growtern results."
          : "Confirm your email address to finish setting up your account."}
      </p>
      {needsPassword && (
        <label className="block">
          <span className="text-xs font-semibold opacity-60">New password</span>
          <input
            type="password"
            required
            minLength={10}
            maxLength={128}
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full text-sm px-3 py-2.5 mt-1 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]"
          />
        </label>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
      <button type="submit" disabled={state === "loading"} className="btn-primary w-full text-sm py-2.5 inline-flex items-center justify-center gap-2">
        {state === "loading" && <Loader2 size={16} className="animate-spin" />}
        {needsPassword ? "Claim my account" : "Confirm my email"}
      </button>
    </form>
  );
}
