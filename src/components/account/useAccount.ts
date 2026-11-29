"use client";

import { useEffect, useState } from "react";

export interface ClientAccount {
  email: string;
  name: string;
}

/** Client-side view of the signed-in account (name and e-mail only). */
export function useAccount() {
  const [account, setAccount] = useState<ClientAccount | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/auth/session", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : { account: null }))
      .then((data) => active && setAccount(data.account ?? null))
      .catch(() => undefined)
      .finally(() => active && setIsLoaded(true));
    return () => {
      active = false;
    };
  }, []);

  return { account, isLoaded, isSignedIn: Boolean(account) };
}

/** Sign out on the server, clear in-progress copies kept in this browser, and go home. */
export async function signOut() {
  await fetch("/api/auth/session", { method: "DELETE" }).catch(() => undefined);
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith("growtern_draft")) localStorage.removeItem(key);
  } catch {
    /* storage unavailable */
  }
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full page load drops the client router cache after an account change (shared lab computers)
  window.location.href = "/";
}
