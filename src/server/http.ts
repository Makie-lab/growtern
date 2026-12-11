/**
 * Route-handler boundary (ADD §6.7, §7.7 Writes and abuse).
 * Same-origin check for writes (403), request size limit (413), simple rate limit (429),
 * session resolution (401) and error mapping with an opaque error id for 500s.
 */
import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { getDb } from "@/server/db";
import type { Db } from "@/server/db/client";
import { ApiError } from "@/server/errors";
import { resolveSession, SESSION_COOKIE, SESSION_TTL_SECONDS, type Account } from "@/server/identity";
import { appUrl } from "@/server/notifications/templates";

export const MAX_BODY_BYTES = 256 * 1024;

export async function currentActor(db?: Db): Promise<Account | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return resolveSession(db ?? (await getDb()), token);
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    // Secure whenever the app is served over HTTPS; plain http://localhost keeps working for local hosting.
    secure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : appUrl().startsWith("https://"),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") throw new ApiError(403, "Cross-site requests are not allowed");
  if (!origin) return; // non-browser clients; browsers always send Origin on these methods
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let originHost: string | null = null;
  try {
    originHost = new URL(origin).host;
  } catch {
    /* fallthrough */
  }
  if (!host || originHost !== host) throw new ApiError(403, "Request origin not allowed");
}

export async function readJson(request: Request): Promise<unknown> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > MAX_BODY_BYTES) throw new ApiError(413, "Request body is too large");
  const text = await request.text();
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new ApiError(413, "Request body is too large");
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(400, "Invalid JSON");
  }
}

// ── Rate limiting (per process; enough for one pilot host) ────────────────

const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs = 60_000) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) throw new ApiError(429, "Too many requests. Please wait a moment and try again.");
  hits.push(now);
  buckets.set(key, hits);
  if (buckets.size > 10_000) buckets.clear();
}

export function clientKey(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
}

// ── Handler wrapper ───────────────────────────────────────────────────────

type Ctx<P> = { params: Promise<P> };
interface HandlerArgs<P> {
  request: Request;
  params: P;
  db: Db;
  actor: Account | null;
}

export function handler<P = Record<string, string>>(
  fn: (args: HandlerArgs<P>) => Promise<Response>,
  options: { writeLimitPerMinute?: number } = {}
) {
  return async (request: Request, ctx: Ctx<P>) => {
    try {
      const write = !["GET", "HEAD", "OPTIONS"].includes(request.method);
      if (write) assertSameOrigin(request);
      const db = await getDb();
      const actor = await currentActor(db);
      if (write) rateLimit(`w:${actor?.id ?? clientKey(request)}`, options.writeLimitPerMinute ?? 120);
      return await fn({ request, params: ctx?.params ? await ctx.params : ({} as P), db, actor });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

export function errorResponse(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message, ...(err.extra ?? {}) }, { status: err.status });
  }
  const errorId = randomUUID();
  console.error(`[api] error ${errorId}`, err instanceof Error ? err.message : err);
  return NextResponse.json({ error: "Something went wrong", errorId }, { status: 500 });
}
