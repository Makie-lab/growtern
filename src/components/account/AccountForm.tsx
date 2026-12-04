"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, LogIn, ShieldCheck, UserPlus } from "lucide-react";
import ConsentFields, { consentGiven, NO_CONSENT, type ConsentValue } from "@/components/study/ConsentFields";
import ProfileFields, { EMPTY_PROFILE, profilePayload, profileProblem, type ProfileValue } from "@/components/study/ProfileFields";
import { PART_TITLES } from "@/data/study/survey";

const input =
  "w-full text-sm px-3 py-2.5 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

/** Sign-up steps: the consent, Part I, then the account itself. Nothing is stored before the last step. */
const SIGN_UP_STEPS = [
  { id: "consent", title: "Consent and data privacy" },
  { id: "profile", title: PART_TITLES.profile },
  { id: "account", title: "Your account" },
] as const;

/**
 * Sign-in (e-mail, password), and sign-up: the Informed Consent, Part I (Demographic Profile)
 * and the account (full name, e-mail, password), sent together so that the account, the
 * consent and Part I are created at once.
 */
export default function AccountForm({ mode, phase = "pilot" }: { mode: "sign-in" | "sign-up"; phase?: "pilot" | "main" }) {
  const params = useSearchParams();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [consent, setConsent] = useState<ConsentValue>(NO_CONSENT);
  const [profile, setProfile] = useState<ProfileValue>(EMPTY_PROFILE);

  const signUp = mode === "sign-up";
  const current = signUp ? SIGN_UP_STEPS[step].id : "account";

  // Only allow redirects back into this site ("//host" and "/\host" would leave it).
  const raw = params.get("redirect_url") ?? (signUp ? "/assessment/take" : "/");
  const redirectTo = /^\/(?![/\\])/.test(raw) && !/[\u0000-\u001f]/.test(raw) ? raw : "/";

  function go(i: number) {
    setError(null);
    setStep(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function next() {
    if (current === "consent" && !consentGiven(consent)) {
      setError("Tick the two required boxes to take part. You may stop at any time without penalty.");
      return;
    }
    if (current === "profile") {
      const problem = profileProblem(profile);
      if (problem) {
        setError(problem);
        return;
      }
    }
    go(step + 1);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (signUp && current !== "account") {
      next();
      return;
    }
    if (signUp && password !== confirmPassword) {
      setError("The two passwords do not match.");
      return;
    }
    setLoading(true);
    const res = await fetch(signUp ? "/api/auth/sign-up" : "/api/auth/sign-in", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(signUp ? { fullName, email, password, confirmPassword, consent, profile: profilePayload(profile) } : { email, password }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.href = redirectTo;
      return;
    }
    const data = res ? await res.json().catch(() => ({})) : {};
    setLoading(false);
    // The server names the part a message is about: show it on that step.
    const back = SIGN_UP_STEPS.findIndex((s) => s.id === data.part);
    if (signUp && back >= 0) setStep(back);
    setError(data.error ?? "Could not reach the server. Check that the system is running.");
  }

  const type = show ? "text" : "password";

  return (
    <form onSubmit={submit} className={`glass-card p-6 w-full space-y-4 ${signUp ? "max-w-2xl" : "max-w-sm"}`} noValidate={false}>
      {signUp && (
        <>
          <ol className="grid grid-cols-3 gap-2" aria-label="Sign-up steps">
            {SIGN_UP_STEPS.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  disabled={i > step}
                  onClick={() => go(i)}
                  aria-current={i === step ? "step" : undefined}
                  className={`w-full text-left rounded-xl px-2.5 py-2 text-[11px] font-semibold border transition-colors ${
                    i === step ? "border-[var(--accent)] accent-bg" : "border-[var(--hairline)]"
                  } ${i > step ? "opacity-40 cursor-not-allowed" : "hover:bg-[var(--tint)]"}`}
                >
                  <span className="opacity-60 mr-1">{i + 1}.</span>
                  {s.id === "profile" ? "Part I" : s.id === "consent" ? "Consent" : "Account"}
                </button>
              </li>
            ))}
          </ol>
          <h2 className="text-lg font-bold">{SIGN_UP_STEPS[step].title}</h2>
        </>
      )}

      {current === "consent" && <ConsentFields phase={phase} value={consent} onChange={setConsent} />}
      {current === "profile" && (
        <>
          <p className="text-xs opacity-60">These answers are part of the study. They are stored encrypted, apart from your name and e-mail address.</p>
          <ProfileFields value={profile} onChange={setProfile} />
        </>
      )}

      {current === "account" && (
        <div className={`space-y-4 ${signUp ? "max-w-sm" : ""}`}>
          {signUp && (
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
              {signUp && <span className="font-normal opacity-70">at least 8 characters</span>}
            </span>
            <div className="relative mt-1">
              <input
                className={`${input} pr-10`}
                type={type}
                required
                minLength={signUp ? 8 : 1}
                maxLength={128}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={signUp ? "new-password" : "current-password"}
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 -translate-y-1/2 p-1 opacity-50 hover:opacity-100" aria-label={show ? "Hide password" : "Show password"}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </label>
          {signUp && (
            <label className="block">
              <span className="text-xs font-semibold opacity-60">Confirm password</span>
              <input className={`${input} mt-1`} type={type} required minLength={8} maxLength={128} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </label>
          )}
        </div>
      )}

      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}

      {signUp ? (
        <div className="flex flex-wrap items-center gap-2 pt-2">
          {step > 0 && (
            <button type="button" onClick={() => go(step - 1)} className="btn-secondary text-sm px-4 py-2">
              <ArrowLeft size={15} /> Back
            </button>
          )}
          <span className="flex-1" />
          {current === "account" ? (
            <button type="submit" disabled={loading} className="btn-primary text-sm px-5 py-2 inline-flex items-center justify-center gap-2">
              {loading ? <Loader2 size={16} className="animate-spin" /> : <UserPlus size={16} />} Create account
            </button>
          ) : (
            <button type="button" onClick={next} className="btn-primary text-sm px-5 py-2">
              Continue <ArrowRight size={15} />
            </button>
          )}
        </div>
      ) : (
        <button type="submit" disabled={loading} className="btn-primary w-full text-sm py-2.5 inline-flex items-center justify-center gap-2">
          {loading ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />} Sign in
        </button>
      )}

      <p className="text-[11px] opacity-50 text-center">
        {signUp ? (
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
        {signUp
          ? "Your account holds only your name, e-mail and a protected password. Your consent, Part I and your study answers are stored apart from it, encrypted. No student number is asked."
          : "Forgot your password? Ask the research team to reset it; they will confirm your identity first."}
      </p>
    </form>
  );
}
