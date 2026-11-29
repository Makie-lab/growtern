"use client";

import { useState } from "react";
import { KeyRound, Loader2, LogOut, Save, UserRound } from "lucide-react";
import { signOut } from "./useAccount";

const input =
  "w-full text-sm px-3 py-2 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

async function send(url: string, method: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const data = res ? await res.json().catch(() => ({})) : {};
  return data.error ?? "Could not reach the server. Try again.";
}

/** Name (editable), e-mail, password change and sign-out (decision G4). */
export default function AccountSettings({ name, email, createdAt }: { name: string; email: string; createdAt: string }) {
  const [fullName, setFullName] = useState(name);
  const [nameState, setNameState] = useState<{ saving: boolean; msg: string | null; err: string | null }>({ saving: false, msg: null, err: null });
  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [pwState, setPwState] = useState<{ saving: boolean; msg: string | null; err: string | null }>({ saving: false, msg: null, err: null });

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    setNameState({ saving: true, msg: null, err: null });
    const err = await send("/api/account", "PATCH", { fullName });
    setNameState({ saving: false, msg: err ? null : "Name saved.", err });
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    if (pw.newPassword !== pw.confirmPassword) {
      setPwState({ saving: false, msg: null, err: "The two new passwords do not match." });
      return;
    }
    setPwState({ saving: true, msg: null, err: null });
    const err = await send("/api/account/password", "POST", pw);
    if (!err) setPw({ currentPassword: "", newPassword: "", confirmPassword: "" });
    setPwState({ saving: false, msg: err ? null : "Password changed. Other devices were signed out.", err });
  }

  return (
    <section className="glass-card p-5 space-y-5">
      <h2 className="font-semibold flex items-center gap-2">
        <UserRound size={16} /> Account
      </h2>

      <form onSubmit={saveName} className="space-y-2">
        <label className="block">
          <span className="text-xs font-semibold opacity-60">Full name</span>
          <input className={`${input} mt-1`} required minLength={2} maxLength={100} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
        </label>
        <div className="flex items-center gap-2">
          <button type="submit" disabled={nameState.saving || fullName.trim() === name} className="btn-secondary text-xs px-4 py-1.5 disabled:opacity-50">
            {nameState.saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />} Save name
          </button>
          {nameState.msg && <span className="text-xs text-emerald-600">{nameState.msg}</span>}
          {nameState.err && (
            <span className="text-xs text-red-500" role="alert">
              {nameState.err}
            </span>
          )}
        </div>
      </form>

      <div className="text-xs space-y-1">
        <p>
          <span className="font-semibold opacity-60">E-mail</span> <span className="ml-1">{email}</span>
        </p>
        <p className="opacity-55">To correct your e-mail address, contact the research team.</p>
        <p className="opacity-55">Account created {new Date(createdAt).toLocaleDateString("en-PH", { timeZone: "Asia/Manila", year: "numeric", month: "long", day: "numeric" })}</p>
      </div>

      <form onSubmit={changePassword} className="space-y-2 pt-4 border-t border-[var(--hairline)]">
        <p className="text-xs font-semibold opacity-60 flex items-center gap-1.5">
          <KeyRound size={13} /> Change password
        </p>
        <input className={input} type="password" required placeholder="Current password" autoComplete="current-password" value={pw.currentPassword} onChange={(e) => setPw((p) => ({ ...p, currentPassword: e.target.value }))} />
        <input className={input} type="password" required minLength={8} maxLength={128} placeholder="New password (at least 8 characters)" autoComplete="new-password" value={pw.newPassword} onChange={(e) => setPw((p) => ({ ...p, newPassword: e.target.value }))} />
        <input className={input} type="password" required minLength={8} maxLength={128} placeholder="Confirm new password" autoComplete="new-password" value={pw.confirmPassword} onChange={(e) => setPw((p) => ({ ...p, confirmPassword: e.target.value }))} />
        <div className="flex items-center gap-2 flex-wrap">
          <button type="submit" disabled={pwState.saving} className="btn-secondary text-xs px-4 py-1.5 disabled:opacity-50">
            {pwState.saving ? <Loader2 size={13} className="animate-spin" /> : <KeyRound size={13} />} Change password
          </button>
          {pwState.msg && <span className="text-xs text-emerald-600">{pwState.msg}</span>}
          {pwState.err && (
            <span className="text-xs text-red-500" role="alert">
              {pwState.err}
            </span>
          )}
        </div>
      </form>

      <div className="pt-4 border-t border-[var(--hairline)]">
        <button type="button" onClick={() => signOut()} className="btn-secondary text-xs px-4 py-1.5 hover:text-red-500">
          <LogOut size={13} /> Sign out
        </button>
      </div>
    </section>
  );
}
