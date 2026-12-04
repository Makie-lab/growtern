/**
 * Small helpers for the API routes: JSON bodies, same-origin check (CSRF), a simple
 * in-memory rate limit, and one place that turns errors into safe messages.
 */
import { NextResponse, type NextRequest } from "next/server";
import { AuthError } from "@/lib/auth/core";
import { UniqueViolationError } from "@/lib/db/client";
import { StudyError } from "@/lib/study/service";
import { ValidationError } from "@/lib/study/validate";

export class HttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.includes("application/json")) throw new HttpError("Send JSON.", 415);
  const text = await request.text();
  if (text.length > 64 * 1024) throw new HttpError("Request is too large.", 413);
  try {
    const value = JSON.parse(text || "{}");
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value as Record<string, unknown>;
  } catch {
    throw new HttpError("Invalid JSON.", 400);
  }
}

/**
 * Refuse state-changing requests that come from another site. The session cookie is
 * SameSite=Lax as well; this is a second check.
 */
export function assertSameOrigin(request: NextRequest) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin) {
    let originHost: string;
    try {
      originHost = new URL(origin).host;
    } catch {
      throw new HttpError("Forbidden.", 403);
    }
    if (!host || originHost !== host) throw new HttpError("Forbidden.", 403);
    return;
  }
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") throw new HttpError("Forbidden.", 403);
}

const hits = new Map<string, number[]>();

function take(key: string, limit: number, windowMs: number, now: number): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

function prune(windowMs: number, now: number) {
  if (hits.size < 5_000) return;
  for (const [key, times] of hits) if (times.every((t) => now - t >= windowMs)) hits.delete(key);
}

/**
 * Allow at most `perClient` requests per `windowMs` from one client address, and at most
 * `overall` from all clients together (per server process).
 *
 * The client address is the first X-Forwarded-For entry. Next.js fills that header from the
 * connection when it is missing, and a hosting proxy such as Vercel overwrites it, but on a
 * local server a client can send its own value; the overall limit caps what that gains.
 */
export function rateLimit(request: NextRequest, name: string, perClient: number, windowMs: number, overall = perClient * 12) {
  const now = Date.now();
  prune(windowMs, now);
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim().slice(0, 64) || "unknown";
  if (!take(`${name}:*`, overall, windowMs, now) || !take(`${name}:${ip}`, perClient, windowMs, now)) {
    throw new HttpError("Too many attempts. Wait a minute and try again.", 429);
  }
}

export function noStore<T extends NextResponse>(res: T): T {
  res.headers.set("Cache-Control", "no-store");
  return res;
}

export function jsonOk(body: unknown, status = 200) {
  return noStore(NextResponse.json(body, { status }));
}

/** Turn any error into a response; unexpected errors are logged without personal data. */
export function errorResponse(e: unknown) {
  if (e instanceof HttpError || e instanceof AuthError || e instanceof StudyError) {
    return jsonOk({ error: e.message }, e.status);
  }
  if (e instanceof ValidationError) return jsonOk(e.part ? { error: e.message, part: e.part } : { error: e.message }, 400);
  if (e instanceof UniqueViolationError) return jsonOk({ error: "That already exists." }, 409);
  console.error("[api] unexpected error:", e instanceof Error ? `${e.name}: ${e.message}` : e);
  return jsonOk({ error: "Something went wrong. Please try again." }, 500);
}
