/**
 * Local identity provider (ADD §5.7 Identity provider → Account, §7.7, ADR-07).
 *
 * The document leaves the external identity vendor open, so this module plays that role
 * locally: password sign-in plus email verification, which proves the user controls the
 * address. Sessions are random tokens; only their SHA-256 hash is stored. An email alone
 * can never claim an account or its history.
 */
import { createHash, randomBytes } from "node:crypto";
import type { Db, Queryable } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { recordEvent } from "@/server/events";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/passwords";

export const SESSION_COOKIE = "growtern_app_session";
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;
export const PRIVACY_NOTICE_VERSION = "2026-12-v1";
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

export type Role = "learner" | "expert" | "reviewer" | "admin";
export const USER_TYPES = ["student", "graduate", "employee", "freelancer", "job_seeker"] as const;
export type UserType = (typeof USER_TYPES)[number];

export interface Account {
  id: string;
  email: string;
  fullName: string | null;
  role: Role;
  userType: UserType;
  schoolOrCompany: string | null;
  city: string | null;
  emailVerified: boolean;
  createdAt: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : String(v));

interface AccountRow {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  user_type: UserType;
  school_or_company: string | null;
  city: string | null;
  email_verified_at: Date | string | null;
  created_at: Date | string;
}

const ACCOUNT_COLUMNS = "a.id, a.email, a.full_name, a.role, a.user_type, a.school_or_company, a.city, a.email_verified_at, a.created_at";

export function toAccount(r: AccountRow): Account {
  return {
    id: r.id,
    email: r.email,
    fullName: r.full_name,
    role: r.role,
    userType: r.user_type,
    schoolOrCompany: r.school_or_company,
    city: r.city,
    emailVerified: Boolean(r.email_verified_at),
    createdAt: iso(r.created_at),
  };
}

/** The account fields the browser may see. */
export const publicAccount = (a: Account) => ({
  email: a.email,
  name: a.fullName,
  role: a.role,
  userType: a.userType,
  emailVerified: a.emailVerified,
});

export function normaliseEmail(raw: unknown): string {
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!EMAIL.test(email) || email.length > 200) throw new ApiError(400, "Enter a valid email address");
  return email;
}

export async function getAccountById(db: Queryable, id: string): Promise<Account | null> {
  const row = (await db.query<AccountRow>(`SELECT ${ACCOUNT_COLUMNS} FROM accounts a WHERE a.id = $1::uuid`, [id])).rows[0];
  return row ? toAccount(row) : null;
}

export async function register(
  db: Db,
  input: { email: unknown; password: unknown; fullName: unknown; privacyConsent: unknown }
): Promise<{ account: Account; claimPending: boolean }> {
  const email = normaliseEmail(input.email);
  const password = typeof input.password === "string" ? input.password : "";
  const problem = passwordProblem(password);
  if (problem) throw new ApiError(400, problem);
  if (input.privacyConsent !== true) throw new ApiError(400, "Please read and accept the privacy notice");
  const fullName = typeof input.fullName === "string" ? input.fullName.trim().slice(0, 80) || null : null;
  const hash = await hashPassword(password);

  return db.transaction(async (tx) => {
    const existing = (
      await tx.query<{ id: string; password_hash: string | null; email_verified_at: Date | null }>(
        "SELECT id, password_hash, email_verified_at FROM accounts WHERE email = $1 FOR UPDATE",
        [email]
      )
    ).rows[0];
    if (existing?.password_hash && existing.email_verified_at) {
      throw new ApiError(409, "An account with this email already exists. Sign in instead.");
    }
    if (existing?.password_hash) {
      throw new ApiError(409, "This account is waiting for email verification. Sign in to resend the link.");
    }
    if (existing) {
      // Migrated prototype account (no password). Never link by email alone (ADR-07): the password is set
      // only from the emailed claim link, so only the mailbox owner can unlock the history.
      await recordEvent(tx, { eventType: "AccountRegistered", aggregateId: existing.id, aggregateVersion: 1, data: { state: "unclaimed" } });
      return { account: (await getAccountById(tx, existing.id))!, claimPending: true };
    }
    const id = (
      await tx.query<{ id: string }>(
        `INSERT INTO accounts (email, password_hash, full_name, privacy_notice_version, privacy_consent_at)
         VALUES ($1, $2, $3, $4, now()) RETURNING id`,
        [email, hash, fullName, PRIVACY_NOTICE_VERSION]
      )
    ).rows[0].id;
    await recordEvent(tx, { eventType: "AccountRegistered", aggregateId: id, aggregateVersion: 1, data: { state: "unverified" } });
    return { account: (await getAccountById(tx, id))!, claimPending: false };
  });
}

export async function signIn(db: Queryable, rawEmail: unknown, password: unknown): Promise<{ account: Account; token: string }> {
  const email = normaliseEmail(rawEmail);
  const row = (
    await db.query<AccountRow & { password_hash: string | null }>(
      `SELECT ${ACCOUNT_COLUMNS}, a.password_hash FROM accounts a WHERE a.email = $1`,
      [email]
    )
  ).rows[0];
  const ok = await verifyPassword(typeof password === "string" ? password : "", row?.password_hash ?? null);
  if (!row || !ok) throw new ApiError(401, "Email or password is incorrect");
  return { account: toAccount(row), token: await createSession(db, row.id) };
}

export async function createSession(db: Queryable, accountId: string, ttlSeconds = SESSION_TTL_SECONDS): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.query(
    `INSERT INTO sessions (token_hash, account_id, expires_at) VALUES ($1, $2::uuid, now() + make_interval(secs => $3))`,
    [sha256(token), accountId, ttlSeconds]
  );
  return token;
}

/** Returns the account for a valid, unexpired, unrevoked session token; null otherwise (401). */
export async function resolveSession(db: Queryable, token: string | undefined | null): Promise<Account | null> {
  if (!token || token.length > 100) return null;
  const row = (
    await db.query<AccountRow>(
      `SELECT ${ACCOUNT_COLUMNS} FROM sessions s JOIN accounts a ON a.id = s.account_id
        WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > now()`,
      [sha256(token)]
    )
  ).rows[0];
  return row ? toAccount(row) : null;
}

export async function revokeSession(db: Queryable, token: string | undefined | null): Promise<void> {
  if (!token) return;
  await db.query("UPDATE sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL", [sha256(token)]);
}

/** Called by the notification worker right before sending, so no token ever sits in an event or job. */
export async function issueVerificationToken(db: Queryable, accountId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.query(
    `INSERT INTO email_verification_tokens (token_hash, account_id, expires_at) VALUES ($1, $2::uuid, $3::timestamptz)`,
    [sha256(token), accountId, new Date(Date.now() + VERIFY_TTL_MS).toISOString()]
  );
  return token;
}

/** Accounts without a password (migrated prototype users) must choose one with the link. */
export async function tokenNeedsPassword(db: Queryable, token: unknown): Promise<boolean | null> {
  if (typeof token !== "string" || !token || token.length > 100) return null;
  const row = (
    await db.query<{ needs: boolean }>(
      `SELECT a.password_hash IS NULL AS needs FROM email_verification_tokens t JOIN accounts a ON a.id = t.account_id
        WHERE t.token_hash = $1 AND t.used_at IS NULL AND t.expires_at > now()`,
      [sha256(token)]
    )
  ).rows[0];
  return row ? row.needs : null;
}

export async function verifyEmail(db: Db, token: unknown, newPassword?: unknown): Promise<Account> {
  if (typeof token !== "string" || !token || token.length > 100) throw new ApiError(400, "Invalid verification link");
  let hash: string | null = null;
  if (typeof newPassword === "string" && newPassword) {
    const problem = passwordProblem(newPassword);
    if (problem) throw new ApiError(400, problem);
    hash = await hashPassword(newPassword);
  }
  return db.transaction(async (tx) => {
    const row = (
      await tx.query<{ account_id: string; has_password: boolean }>(
        `SELECT t.account_id, a.password_hash IS NOT NULL AS has_password
           FROM email_verification_tokens t JOIN accounts a ON a.id = t.account_id
          WHERE t.token_hash = $1 AND t.used_at IS NULL AND t.expires_at > now() FOR UPDATE OF t`,
        [sha256(token)]
      )
    ).rows[0];
    if (!row) throw new ApiError(400, "This verification link is invalid or has expired");
    if (!row.has_password && !hash) throw new ApiError(400, "Choose a password to claim your account");
    await tx.query("UPDATE email_verification_tokens SET used_at = now() WHERE token_hash = $1", [sha256(token)]);
    await tx.query(
      `UPDATE accounts SET email_verified_at = COALESCE(email_verified_at, now()), legacy_unclaimed = false,
              password_hash = CASE WHEN password_hash IS NULL THEN $2 ELSE password_hash END, updated_at = now()
        WHERE id = $1::uuid`,
      [row.account_id, hash]
    );
    return (await getAccountById(tx, row.account_id))!;
  });
}

/** Queues a new verification email (rate-limited by the route). */
export async function requestVerificationEmail(db: Db, account: Account): Promise<void> {
  if (account.emailVerified) return;
  await db.transaction((tx) =>
    recordEvent(tx, { eventType: "AccountRegistered", aggregateId: account.id, aggregateVersion: 1, data: { state: "unverified" } })
  );
}

export async function updateProfile(
  db: Queryable,
  account: Account,
  body: Record<string, unknown> | null
): Promise<Account> {
  const userType = body?.userType as UserType;
  if (!USER_TYPES.includes(userType)) throw new ApiError(400, "Invalid user type");
  const has = (key: string) => body !== null && Object.prototype.hasOwnProperty.call(body, key);
  const clean = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, 120) || null : null);
  await db.query(
    `UPDATE accounts SET user_type = $2, school_or_company = $3, city = $4, updated_at = now() WHERE id = $1::uuid`,
    [
      account.id,
      userType,
      has("schoolOrCompany") ? clean(body?.schoolOrCompany) : account.schoolOrCompany,
      has("city") ? clean(body?.city) : account.city,
    ]
  );
  return (await getAccountById(db, account.id))!;
}

// ── Authorization helpers (ADD §6.7 "Authorization at the application boundary") ──

export function requireActor(actor: Account | null): Account {
  if (!actor) throw new ApiError(401, "Sign in to continue");
  return actor;
}

export function requireRole(actor: Account | null, roles: Role[]): Account {
  const a = requireActor(actor);
  if (!roles.includes(a.role)) throw new ApiError(403, "Your role does not allow this action");
  return a;
}

/** Learner actions that save personal records need a verified email (ADD §4.6 Identity and ownership). */
export function requireVerifiedLearner(actor: Account | null): Account {
  const a = requireRole(actor, ["learner"]);
  if (!a.emailVerified) throw new ApiError(403, "Verify your email address first. Check your inbox for the link.");
  return a;
}
