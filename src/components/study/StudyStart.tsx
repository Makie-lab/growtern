"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { PART_TITLES } from "@/data/study/survey";
import ConsentFields, { consentGiven, NO_CONSENT, type ConsentValue } from "./ConsentFields";
import ProfileFields, { EMPTY_PROFILE, profilePayload, profileProblem, type ProfileValue } from "./ProfileFields";

/**
 * Consent and Part I for an account without a response, for example after a withdrawal.
 * New accounts give both on the sign-up form. With `hasConsent` (an older response that has
 * the consent but not Part I), only Part I is asked.
 */
export default function StudyStart({ phase, hasConsent = false }: { phase: "pilot" | "main"; hasConsent?: boolean }) {
  const [consent, setConsent] = useState<ConsentValue>(NO_CONSENT);
  const [profile, setProfile] = useState<ProfileValue>(EMPTY_PROFILE);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setError(null);
    if (!hasConsent && !consentGiven(consent)) {
      setError("Tick the two required boxes to take part. You may stop at any time without penalty.");
      return;
    }
    const problem = profileProblem(profile);
    if (problem) {
      setError(problem);
      return;
    }
    setSaving(true);
    const res = await fetch("/api/questionnaire", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(hasConsent ? { step: "profile", data: profilePayload(profile) } : { step: "start", data: { consent, profile: profilePayload(profile) } }),
    }).catch(() => null);
    if (res?.ok) {
      window.location.reload();
      return;
    }
    const body = res ? await res.json().catch(() => ({})) : {};
    setError(body.error ?? "Could not save. Check your connection and try again.");
    setSaving(false);
  }

  return (
    <section className="glass-card p-5 sm:p-8 space-y-8">
      {!hasConsent && (
        <div>
          <h2 className="text-xl font-bold mb-3">Consent and data privacy</h2>
          <ConsentFields phase={phase} value={consent} onChange={setConsent} />
        </div>
      )}
      <div>
        <h2 className="text-xl font-bold mb-3">{PART_TITLES.profile}</h2>
        <ProfileFields value={profile} onChange={setProfile} />
      </div>
      {error && (
        <p className="text-sm text-red-500" role="alert">
          {error}
        </p>
      )}
      <div className="flex justify-end pt-5 border-t border-[var(--hairline)]">
        <button type="button" disabled={saving} onClick={save} className="btn-primary text-sm px-5 py-2">
          {saving ? <Loader2 size={15} className="animate-spin" /> : null} Save and start the test <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}
