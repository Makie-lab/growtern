/**
 * Session cookie handling for pages and API routes (Next.js server only).
 *
 * Cookie `growtern_session`: random token, HttpOnly, SameSite=Lax, Secure when the site is
 * served over HTTPS (COOKIE_SECURE=auto, the default; set yes or no to force it), 7 days.
 */
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { accountForToken, SESSION_DAYS, type SessionResult } from "./core";

export const SESSION_COOKIE = "growtern_session";

export interface Account {
  accountId: string;
  email: string;
  name: string;
  createdAt: Date;
}

function secureFor(proto: string | null): boolean {
  const setting = (process.env.COOKIE_SECURE ?? "auto").toLowerCase();
  if (setting === "yes" || setting === "true" || setting === "1") return true;
  if (setting === "no" || setting === "false" || setting === "0") return false;
  return proto === "https";
}

function requestProto(request: NextRequest): string {
  return (request.headers.get("x-forwarded-proto") ?? request.nextUrl.protocol.replace(":", "")).split(",")[0].trim();
}

export function setSessionCookie(request: NextRequest, response: NextResponse, session: SessionResult) {
  response.cookies.set(SESSION_COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: secureFor(requestProto(request)),
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export function clearSessionCookie(request: NextRequest, response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: secureFor(requestProto(request)),
    path: "/",
    maxAge: 0,
  });
}

export function sessionToken(request: NextRequest): string | undefined {
  return request.cookies.get(SESSION_COOKIE)?.value;
}

/** The signed-in account for an API route, or null. */
export async function accountFromRequest(request: NextRequest): Promise<Account | null> {
  const token = sessionToken(request);
  if (!token) return null;
  const s = await accountForToken(await getDb(), token);
  return s ? { accountId: s.accountId, email: s.email, name: s.fullName, createdAt: s.createdAt } : null;
}

/** The signed-in account for a page (server component), or null. */
export async function getAccount(): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const s = await accountForToken(await getDb(), token);
  return s ? { accountId: s.accountId, email: s.email, name: s.fullName, createdAt: s.createdAt } : null;
}

/** For pages that need an account: redirect to sign-in otherwise. */
export async function requireAccount(returnTo: string): Promise<Account> {
  const account = await getAccount();
  if (!account) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnTo)}`);
  return account;
}

/** Whether the current page request came over HTTPS (for links shown to the user). */
export async function isHttps(): Promise<boolean> {
  const h = await headers();
  return (h.get("x-forwarded-proto") ?? "").startsWith("https");
}
