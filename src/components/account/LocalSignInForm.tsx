"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { Info, Loader2, LogIn } from "lucide-react";

/** Sign-in and sign-up with e-mail and password (accounts stored in Microsoft SQL, bcrypt hashes). */
export default function LocalSignInForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const params = useSearchParams();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only allow redirects back into this site.
  const raw = params.get("redirect_url") ?? "/";
  const redirectTo = raw.startsWith("/") && !raw.startsWith("//") ? raw : "/";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, name, email, password }),
    });
    if (res.ok) {
      window.location.href = redirectTo;
      return;
    }
    const data = await res.json().catch(() => ({}));
    setError(data.error ?? "Could not sign in");
    setLoading(false);
  }

  const input = "w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

  return (
    <form onSubmit={submit} className="glass-card p-6 w-full max-w-sm space-y-4">
      {mode === "sign-up" && (
        <label className="block">
          <span className="text-xs font-semibold opacity-60">Full name</span>
          <input className={`${input} mt-1`} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Juan Dela Cruz" maxLength={80} autoComplete="name" />
        </label>
      )}
      <label className="block">
        <span className="text-xs font-semibold opacity-60">Email</span>
        <input className={`${input} mt-1`} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
      </label>
      <label className="block">
        <span className="text-xs font-semibold opacity-60">Password{mode === "sign-up" ? " (at least 8 characters)" : ""}</span>
        <input className={`${input} mt-1`} type="password" required minLength={mode === "sign-up" ? 8 : 1} value={password}
          onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "sign-up" ? "new-password" : "current-password"} />
      </label>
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
        Your account details are stored apart from your answers. You are not asked for your student number.
      </p>
    </form>
  );
}
