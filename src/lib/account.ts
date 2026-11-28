/**
 * Accounts and sign-in sessions, stored in Microsoft SQL.
 *
 * Passwords are bcrypt hashes (careerpath.accounts.password_hash). A session is a random
 * 256-bit token in the httpOnly cookie `growtern_session`; the database keeps only its
 * SHA-256 hash (careerpath.web_sessions via sp_session_*), so sessions work on hosts with
 * several short-lived copies of the app (Vercel) and a copy of the table cannot be used to
 * take over a session.
 */
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { call, q1 } from "@/lib/sql";

export const SESSION_COOKIE = "growtern_session";
export const SESSION_SECONDS = 7 * 24 * 60 * 60;

export type RespondentStatus = "graduating" | "fresh_graduate";

export interface Respondent {
  respondent_uuid: string;
  respondent_status: RespondentStatus | null;
  consent_expert_review: boolean;
  consented_at: Date;
  grad_month: number | null;
  grad_year: number | null;
  current_job_pathway: string | null;
  is_demo: boolean;
}

export interface Account {
  userId: number;
  email: string;
  name: string | null;
  role: "respondent" | "researcher";
  createdAt: Date;
  respondent: Respondent | null;
}

/** "student" / "graduate" labels used by the GrowTern UI, from the respondent status (Part I). */
export function userTypeOf(account: Account | null): "student" | "graduate" | null {
  const s = account?.respondent?.respondent_status;
  return s === "graduating" ? "student" : s === "fresh_graduate" ? "graduate" : null;
}

async function loadAccount(accountId: number): Promise<Account | null> {
  const a = await q1<{ account_id: number; email: string; display_name: string; role: Account["role"]; created_at: Date }>(
    "SELECT account_id, email, display_name, role, created_at FROM careerpath.vw_account_session WHERE account_id = @p0",
    [accountId],
  );
  if (!a) return null;
  const r = await q1<Respondent>(
    `SELECT respondent_uuid, respondent_status, consent_expert_review, consented_at, grad_month, grad_year,
            current_job_pathway, is_demo FROM careerpath.vw_respondent_record WHERE account_id = @p0`,
    [accountId],
  );
  return { userId: a.account_id, email: a.email, name: a.display_name, role: a.role, createdAt: a.created_at, respondent: r };
}

export async function getAccount(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length < 32) return null;
  const s = await call<{ p_session_data: string }>("sp_session_read", [token]);
  if (!s) return null;
  try {
    const { accountId } = JSON.parse(s.p_session_data) as { accountId: number };
    return await loadAccount(accountId);
  } catch {
    return null;
  }
}

/** For pages: redirect to sign-in when there is no account. */
export async function requireAccount(returnTo: string): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return account;
}

/** For researcher pages. */
export async function requireResearcher(returnTo: string): Promise<Account> {
  const account = await requireAccount(returnTo);
  if (account.role !== "researcher") redirect("/");
  return account;
}

/** Starts a session for an account and sets the cookie. */
export async function startSession(accountId: number) {
  const token = crypto.randomBytes(32).toString("base64url");
  await call("sp_session_write", [token, JSON.stringify({ accountId }), SESSION_SECONDS]);
  await call("sp_record_login", [accountId]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: SESSION_SECONDS,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await call("sp_session_destroy", [token]);
  jar.delete(SESSION_COOKIE);
  // About one sign-out in ten also removes expired sessions.
  if (Math.random() < 0.1) await call("sp_session_gc").catch(() => undefined);
}

/** Checks e-mail and password; returns the account id or null. */
export async function verifyLogin(email: string, password: string): Promise<number | null> {
  const row = await q1<{ account_id: number; password_hash: string }>(
    "SELECT account_id, password_hash FROM careerpath.vw_account_login WHERE email = @p0",
    [email.trim().toLowerCase()],
  );
  // Compare against a dummy hash when the e-mail is unknown, so timing does not reveal accounts.
  const hash = (row?.password_hash ?? "$2b$10$PadyPa./1Netq1Y4pohvxO4tLYCKZd47CaFU1VkPzAsxIFNnx6rii").replace(/^\$2y\$/, "$2b$");
  const ok = await bcrypt.compare(password, hash);
  return ok && row ? row.account_id : null;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}
