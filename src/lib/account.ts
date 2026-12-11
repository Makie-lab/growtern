/**
 * Page-side session helpers. Sessions are verified against the `sessions` table on every
 * request (ADD §7.7 Identity and session); see src/server/identity.ts.
 */
import { redirect } from "next/navigation";
import { currentActor } from "@/server/http";
import type { Account, Role } from "@/server/identity";

export type { Account } from "@/server/identity";

export async function getAccount(): Promise<Account | null> {
  return currentActor();
}

/** For pages: redirect to sign-in when there is no valid session. */
export async function requireAccount(returnTo: string): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return account;
}

/** For staff pages: wrong role → home. */
export async function requirePageRole(roles: Role[], returnTo: string): Promise<Account> {
  const account = await requireAccount(returnTo);
  if (!roles.includes(account.role)) redirect("/");
  return account;
}
