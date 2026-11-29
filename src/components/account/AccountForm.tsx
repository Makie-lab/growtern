"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react";

const input =
  "w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

/** Sign-up (full name, e-mail, password, confirmation) and sign-in (e-mail, password). */
export default function AccountForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const params = useSearchParams();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only allow redirects back into this site ("//host" and "/\host" would leave it).
  const raw = params.get("redirect_url") ?? (mode === "sign-up" ? "/assessment" : "/");
  const redirectTo = /^\/(?![/\\])/.test(raw) && !/[\u0000-\u001f]/.test(raw) ? raw : "/";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (mode === "sign-up" && password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    const res = await fetch(mode === "sign-up" ? "/api/auth/sign-up" : "/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(mode === "sign-up" ? { fullName, email, password, confirmPassword } : { email, password }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.href = redirectTo;
      return;
    }
    const data = res ? await res.json().catch(() => ({})) : {};
    setError(data.error ?? "Could not reach the server. Check that the system is running.");
    setLoading(false);
  }

  const type = show ? "text" : "password";

  return (
    <form onSubmit={submit} className="glass-card p-6 w-full max-w-sm space-y-4" noValidate={false}>
      {mode === "sign-up" && (
        <label className="block">
          <span className="text-xs font-semibold opacity-60">Full name</span>
          <input className={`${input} mt-1`} required minLength={2} maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Juan Dela Cruz" autoComplete="name" />
        </label>
      )}
      <label className="block">
        <span className="text-xs font-semibold opacity-60">E-mail</span>
        <input className={`${input} mt-1`} type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      </label>
      <label className="block">
        <span className="text-xs font-semibold opacity-60 flex justify-between">
          Password
          {mode === "sign-up" && <span className="font-normal opacity-70">at least 8 characters</span>}
        </span>
        <div className="relative mt-1">
          <input
            className={`${input} pr-10`}
            type={type}
            required
            minLength={mode === "sign-up" ? 8 : 1}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
          />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 opacity-50 hover:opacity-100" aria-label={show ? "Hide password" : "Show password"}>
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </label>
      {mode === "sign-up" && (
        <label className="block">
          <span className="text-xs font-semibold opacity-60">Confirm password</span>
          <input className={`${input} mt-1`} type={type} required minLength={8} maxLength={128} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
        </label>
      )}
      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
      <button type="submit" disabled={loading} className="btn-primary w-full text-sm py-2.5 inline-flex items-center justify-center gap-2">
        {loading ? <Loader2 size={16} className="animate-spin" /> : mode === "sign-up" ? <UserPlus size={16} /> : <LogIn size={16} />}
        {mode === "sign-up" ? "Create account" : "Sign in"}
      </button>
      <p className="text-[11px] opacity-50 text-center">
        {mode === "sign-up" ? (
          <>
            Already have an account?{" "}
            <a href={`/sign-in?redirect_url=${encodeURIComponent(redirectTo)}`} className="underline">
              Sign in
            </a>
          </>
        ) : (
          <>
            New here?{" "}
            <a href={`/sign-up?redirect_url=${encodeURIComponent(redirectTo)}`} className="underline">
              Create an account
            </a>
          </>
        )}
      </p>
      <p className="text-[10px] opacity-55 flex gap-1.5 leading-relaxed border-t border-[var(--hairline)] pt-3">
        <ShieldCheck size={12} className="flex-shrink-0 mt-0.5" />
        {mode === "sign-up"
          ? "Your account holds only your name, e-mail and a protected password. Your study answers are stored apart from it, encrypted. No student number is asked."
          : "Forgot your password? Ask the research team to reset it; they will confirm your identity first."}
      </p>
    </form>
  );
}
