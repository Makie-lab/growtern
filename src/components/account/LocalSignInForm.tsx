"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Info, Loader2, LogIn, MailCheck } from "lucide-react";

/** Email + password sign-in and sign-up. New accounts confirm their email before saving records. */
export default function LocalSignInForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Only allow redirects back into this site.
  const raw = params.get("redirect_url") ?? "/";
  const redirectTo = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch(mode === "sign-up" ? "/api/auth/register" : "/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "sign-up" ? { name, email, password, privacyConsent: consent } : { email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 202) {
      setNotice(data.message ?? "Check your email to continue.");
      setLoading(false);
      return;
    }
    if (res.ok) {
      window.location.href = mode === "sign-up" ? "/dashboard?welcome=1" : redirectTo;
      return;
    }
    setError(data.error ?? "Could not sign in");
    setLoading(false);
  }

  const input = "w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

  if (notice) {
    return (
      <div className="glass-card p-6 w-full max-w-sm space-y-3 text-center">
        <MailCheck size={28} className="mx-auto accent-text" />
        <p className="text-sm">{notice}</p>
        {process.env.NODE_ENV !== "production" && (
          <p className="text-[11px] opacity-60">
            Running locally? Open the <a href="/dev/mailbox" className="underline">local mailbox</a>.
          </p>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="glass-card p-6 w-full max-w-sm space-y-4">
      {mode === "sign-up" && (
        <label className="block">
          <span className="text-xs font-semibold opacity-60">Full name</span>
          <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="Juan Dela Cruz" maxLength={80} autoComplete="name" />
        </label>
      )}
      <label className="block">
        <span className="text-xs font-semibold opacity-60">Email</span>
        <input className={`${input} mt-1`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      </label>
      <label className="block">
        <span className="text-xs font-semibold opacity-60">Password</span>
        <input
          className={`${input} mt-1`}
          type="password"
          required
          minLength={mode === "sign-up" ? 10 : 1}
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
        />
        {mode === "sign-up" && <span className="text-[10px] opacity-50">At least 10 characters.</span>}
      </label>
      {mode === "sign-up" && (
        <label className="flex gap-2 items-start text-[11px] leading-relaxed">
          <input type="checkbox" required checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5" />
          <span>
            I have read the{" "}
            <a href="/privacy" target="_blank" className="underline">
              privacy notice
            </a>{" "}
            and agree that Growtern processes my profile and assessment answers to score them and suggest careers.
          </span>
        </label>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
      <button type="submit" disabled={loading} className="btn-primary w-full text-sm py-2.5 inline-flex items-center justify-center gap-2">
        {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
        {mode === "sign-up" ? "Create personal account" : "Sign in"}
      </button>
      <p className="text-[11px] opacity-50 text-center">
        {mode === "sign-up" ? (
          <>Already have an account? <a href={`/sign-in?redirect_url=${encodeURIComponent(redirectTo)}`} className="underline">Sign in</a></>
        ) : (
          <>New here? <a href={`/sign-up?redirect_url=${encodeURIComponent(redirectTo)}`} className="underline">Create an account</a></>
        )}
      </p>
      <p className="text-[10px] opacity-50 flex gap-1.5 leading-relaxed border-t border-[var(--hairline)] pt-3">
        <Info size={12} className="flex-shrink-0 mt-0.5" />
        {mode === "sign-up"
          ? "We email you a link to confirm your address before you can save assessments."
          : "Used Growtern before the upgrade? Create an account with the same email to claim your history."}
      </p>
    </form>
  );
}
