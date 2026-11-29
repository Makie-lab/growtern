"use client";

import { useState } from "react";
import { Download, Loader2, ShieldCheck, Trash2, UserX } from "lucide-react";
import { RESEARCH_CONTACT } from "@/data/study/consent";

const input =
  "w-full text-sm px-3 py-2 rounded-xl border border-[var(--hairline-strong)] bg-transparent focus:outline-none focus:border-[var(--accent)]";

async function send(url: string, method: string, body: unknown): Promise<string | null> {
  const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  const data = res ? await res.json().catch(() => ({})) : {};
  return data.error ?? "Could not reach the server. Try again.";
}

function PasswordConfirm({
  label,
  button,
  danger,
  onConfirm,
}: {
  label: string;
  button: string;
  danger?: boolean;
  onConfirm: (password: string) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`btn-secondary text-xs px-4 py-1.5 ${danger ? "hover:text-red-500" : ""}`}>
        {danger ? <Trash2 size={13} /> : <UserX size={13} />} {button}
      </button>
    );
  }
  return (
    <form
      className="space-y-2 rounded-xl border border-red-500/30 p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(await onConfirm(password));
        setBusy(false);
      }}
    >
      <p className="text-xs">{label}</p>
      <input className={input} type="password" required placeholder="Your password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <label className="flex items-start gap-2 text-xs">
        <input type="checkbox" checked={sure} onChange={() => setSure((s) => !s)} className="mt-0.5" /> I understand that this cannot be undone.
      </label>
      {error && (
        <p className="text-xs text-red-500" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={!sure || busy || !password} className="btn-primary text-xs px-4 py-1.5 disabled:opacity-50 !bg-red-600 !text-white">
          {busy && <Loader2 size={13} className="animate-spin" />} {button}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-secondary text-xs px-4 py-1.5">
          Cancel
        </button>
      </div>
    </form>
  );
}

/** Data privacy rights of Appendix D (RA 10173): access, withdrawal and deletion. */
export default function DataRights({
  hasResponse,
  expertReview,
  withdrawalOpen,
}: {
  hasResponse: boolean;
  expertReview: boolean;
  withdrawalOpen: boolean;
}) {
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  return (
    <section className="glass-card p-5 space-y-5">
      <h2 className="font-semibold flex items-center gap-2">
        <ShieldCheck size={16} /> Your data
      </h2>

      <div className="space-y-1.5">
        <p className="text-xs opacity-65">Download everything the system keeps about you: your account details, consent, answers and results.</p>
        <a href="/api/account/export" download className="btn-secondary text-xs px-4 py-1.5">
          <Download size={13} /> Download my data
        </a>
      </div>

      {hasResponse && expertReview && (
        <div className="space-y-1.5 pt-4 border-t border-[var(--hairline)]">
          <p className="text-xs opacity-65">You agreed that field experts may review your anonymized profile card. You may withdraw this optional consent at any time.</p>
          <button
            type="button"
            disabled={revoking}
            onClick={async () => {
              setRevoking(true);
              const err = await send("/api/questionnaire/withdraw", "POST", { action: "revoke-expert-review" });
              setRevoking(false);
              if (err) setRevokeError(err);
              else window.location.reload();
            }}
            className="btn-secondary text-xs px-4 py-1.5 disabled:opacity-50"
          >
            {revoking && <Loader2 size={13} className="animate-spin" />} Withdraw expert-review consent
          </button>
          {revokeError && (
            <p className="text-xs text-red-500" role="alert">
              {revokeError}
            </p>
          )}
        </div>
      )}

      {hasResponse && (
        <div className="space-y-1.5 pt-4 border-t border-[var(--hairline)]">
          <p className="text-xs opacity-65">
            Withdraw from the study: your answers and results are deleted. Your account stays until you delete it.
          </p>
          {withdrawalOpen ? (
            <PasswordConfirm
              label="Enter your password to delete your answers and results."
              button="Withdraw my responses"
              onConfirm={async (password) => {
                const err = await send("/api/questionnaire/withdraw", "POST", { action: "withdraw", password });
                if (!err) window.location.reload();
                return err;
              }}
            />
          ) : (
            <p className="text-xs opacity-65">
              Data analysis has started, so responses can no longer be removed here. To exercise your rights, e-mail{" "}
              <a className="underline" href={`mailto:${RESEARCH_CONTACT.email}`}>
                {RESEARCH_CONTACT.email}
              </a>
              .
            </p>
          )}
        </div>
      )}

      <div className="space-y-1.5 pt-4 border-t border-[var(--hairline)]">
        <p className="text-xs opacity-65">
          {hasResponse && !withdrawalOpen
            ? "Delete your account: your name, e-mail and password are removed. Because data analysis has started, your answers stay in the study data with no link to you."
            : `Delete your account: your name, e-mail, password${hasResponse ? ", answers and results" : ""} are removed.`}
        </p>
        <PasswordConfirm
          danger
          label={`Enter your password to delete your account${hasResponse && withdrawalOpen ? " together with your answers and results" : ""}.`}
          button="Delete my account"
          onConfirm={async (password) => {
            const err = await send("/api/account", "DELETE", { password });
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load drops the client router cache after an account change (shared lab computers)
            if (!err) window.location.href = "/";
            return err;
          }}
        />
      </div>

      <p className="text-[11px] opacity-55 pt-3 border-t border-[var(--hairline)]">
        Questions or concerns: {RESEARCH_CONTACT.name},{" "}
        <a className="underline" href={`mailto:${RESEARCH_CONTACT.email}`}>
          {RESEARCH_CONTACT.email}
        </a>
        . You may also contact the Data Protection Officer of the Polytechnic University of the Philippines or the National Privacy Commission.
      </p>
    </section>
  );
}
