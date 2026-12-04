/**
 * Accounts and sessions, without any Next.js dependency (so the tests can call them).
 *
 * - Sign-up: full name, e-mail and password. Sign-in: e-mail and password.
 * - Passwords are hashed with scrypt; the session cookie holds a random token and the
 *   database keeps only its SHA-256 hash, so a copy of the sessions table cannot be used
 *   to sign in.
 * - After 5 wrong passwords the account is locked for 15 minutes. Wrong e-mail and wrong
 *   password give the same message, and both take about the same time.
 */
import { randomUUID } from "node:crypto";
import type { SqlClient, SqlExecutor } from "@/lib/db/client";
import { UniqueViolationError } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import {
  dummyPasswordHash,
  hashPassword,
  newSessionToken,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  sha256Hex,
  verifyPassword,
} from "@/lib/security/crypto";

export const SESSION_DAYS = 7;
export const MAX_FAILED_LOGINS = 5;
export const LOCK_MINUTES = 15;

export class AuthError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 254) throw new AuthError("Enter a valid e-mail address.");
  return email;
}

export function normalizeName(value: unknown): string {
  const name = typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 100) throw new AuthError("Enter your full name (2 to 100 characters).");
  return name;
}

export function checkNewPassword(password: unknown, email?: string): string {
  if (typeof password !== "string") throw new AuthError("Enter a password.");
  if (password.length < PASSWORD_MIN_LENGTH) throw new AuthError(`Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`);
  if (password.length > PASSWORD_MAX_LENGTH) throw new AuthError(`Use at most ${PASSWORD_MAX_LENGTH} characters for your password.`);
  if (email && password.toLowerCase() === email) throw new AuthError("Your password cannot be your e-mail address.");
  return password;
}

export interface SessionResult {
  token: string;
  expiresAt: Date;
  account: { accountId: string; email: string; fullName: string };
}

async function startSession(db: SqlExecutor, accountId: string, now: Date) {
  const token = newSessionToken();
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await repo.insertSession(db, { tokenHash: sha256Hex(token), accountId, now, expiresAt });
  return { token, expiresAt };
}

/**
 * Create an account and sign it in. `alsoStore` runs in the same transaction (the study's
 * consent and Part I), so the account exists only if everything was stored.
 */
export async function signUp(
  db: SqlClient,
  input: { fullName: unknown; email: unknown; password: unknown; confirmPassword: unknown },
  now = new Date(),
  alsoStore?: (tx: SqlExecutor, accountId: string) => Promise<void>,
): Promise<SessionResult> {
  const fullName = normalizeName(input.fullName);
  const email = normalizeEmail(input.email);
  const password = checkNewPassword(input.password, email);
  if (input.confirmPassword !== password) throw new AuthError("The two passwords do not match.");
  const accountId = randomUUID();
  const passwordHash = await hashPassword(password);
  try {
    return await db.transaction(async (tx) => {
      await repo.insertAccount(tx, { accountId, email, fullName, passwordHash, now });
      await repo.recordLoginSuccess(tx, accountId, now);
      if (alsoStore) await alsoStore(tx, accountId);
      const session = await startSession(tx, accountId, now);
      return { ...session, account: { accountId, email, fullName } };
    });
  } catch (e) {
    if (e instanceof UniqueViolationError) throw new AuthError("An account with this e-mail already exists. Sign in instead.", 409);
    throw e;
  }
}

export async function signIn(db: SqlClient, input: { email: unknown; password: unknown }, now = new Date()): Promise<SessionResult> {
  const wrong = new AuthError("E-mail or password is incorrect.", 401);
  let email: string;
  try {
    email = normalizeEmail(input.email);
  } catch {
    throw wrong;
  }
  const password = typeof input.password === "string" ? input.password : "";
  const account = await repo.findAccountByEmail(db, email);
  if (!account) {
    await verifyPassword(password, await dummyPasswordHash());
    throw wrong;
  }
  if (account.lockedUntil && account.lockedUntil > now) {
    const minutes = Math.ceil((account.lockedUntil.getTime() - now.getTime()) / 60000);
    throw new AuthError(`Too many wrong passwords. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`, 429);
  }
  if (!(await verifyPassword(password, account.passwordHash))) {
    const failed = account.failedLogins + 1;
    const lock = failed >= MAX_FAILED_LOGINS ? new Date(now.getTime() + LOCK_MINUTES * 60000) : null;
    await repo.recordLoginFailure(db, account.accountId, lock ? 0 : failed, lock);
    throw wrong;
  }
  await repo.recordLoginSuccess(db, account.accountId, now);
  await repo.deleteExpiredSessions(db, now);
  const session = await startSession(db, account.accountId, now);
  return { ...session, account: { accountId: account.accountId, email: account.email, fullName: account.fullName } };
}

export async function accountForToken(db: SqlExecutor, token: string | undefined, now = new Date()) {
  if (!token || token.length < 40 || token.length > 100) return null;
  return repo.findSession(db, sha256Hex(token), now);
}

export async function signOut(db: SqlExecutor, token: string | undefined) {
  if (token) await repo.deleteSession(db, sha256Hex(token));
}

export async function updateName(db: SqlExecutor, accountId: string, fullName: unknown, now = new Date()) {
  await repo.updateAccountName(db, accountId, normalizeName(fullName), now);
}

/** Change the password; every other session of the account is signed out. */
export async function changePassword(
  db: SqlClient,
  accountId: string,
  input: { currentPassword: unknown; newPassword: unknown; confirmPassword: unknown },
  now = new Date(),
): Promise<SessionResult> {
  const account = await repo.findAccount(db, accountId);
  if (!account) throw new AuthError("Account not found.", 404);
  if (typeof input.currentPassword !== "string" || !(await verifyPassword(input.currentPassword, account.passwordHash))) {
    throw new AuthError("Your current password is incorrect.", 401);
  }
  const password = checkNewPassword(input.newPassword, account.email);
  if (input.confirmPassword !== password) throw new AuthError("The two new passwords do not match.");
  const hash = await hashPassword(password);
  return db.transaction(async (tx) => {
    await repo.updateAccountPassword(tx, accountId, hash, now);
    await repo.deleteSessionsForAccount(tx, accountId);
    const session = await startSession(tx, accountId, now);
    return { ...session, account: { accountId, email: account.email, fullName: account.fullName } };
  });
}

/** Researcher command: set a new password after confirming the person's identity outside the system. */
export async function resetPassword(db: SqlClient, email: string, newPassword: string, now = new Date()) {
  const account = await repo.findAccountByEmail(db, normalizeEmail(email));
  if (!account) throw new AuthError("No account uses this e-mail.", 404);
  const hash = await hashPassword(checkNewPassword(newPassword, account.email));
  await db.transaction(async (tx) => {
    await repo.updateAccountPassword(tx, account.accountId, hash, now);
    await repo.deleteSessionsForAccount(tx, account.accountId);
  });
}

/**
 * Delete the account and everything linked to it, after the password is confirmed.
 * With `keepResponses` (withdrawal closed because data analysis has started), the answers
 * stay in the study data but lose their only link to the person: the account, its sessions
 * and the UUID link are deleted.
 */
export async function deleteAccount(db: SqlClient, accountId: string, password: unknown, options: { keepResponses?: boolean } = {}) {
  const account = await repo.findAccount(db, accountId);
  if (!account) throw new AuthError("Account not found.", 404);
  if (typeof password !== "string" || !(await verifyPassword(password, account.passwordHash))) {
    throw new AuthError("Your password is incorrect.", 401);
  }
  await db.transaction((tx) => (options.keepResponses ? repo.deleteAccountOnly(tx, accountId) : repo.deleteAccountAndAnswers(tx, accountId)));
}

export async function confirmPassword(db: SqlExecutor, accountId: string, password: unknown) {
  const account = await repo.findAccount(db, accountId);
  if (!account || typeof password !== "string" || !(await verifyPassword(password, account.passwordHash))) {
    throw new AuthError("Your password is incorrect.", 401);
  }
}
