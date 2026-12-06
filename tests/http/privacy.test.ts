/**
 * Phase 3: end-to-end privacy and workflow checks over HTTP, against a running server.
 *
 *   npm run build && npm start          (in one terminal, with the study database in .env)
 *   npm run test:http                   (in another; BASE_URL defaults to http://127.0.0.1:3000)
 *
 * The tests create throwaway accounts with random e-mail addresses under @e2e.test and
 * delete them at the end. With the database settings from .env they also read the raw
 * database rows to show that answers, passwords and session tokens are not stored in clear.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { loadEnv } from "../../scripts/lib/env";

loadEnv();
const BASE = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(/\/$/, "");
const run = randomBytes(3).toString("hex");
const ip = `10.${randomBytes(1)[0]}.${randomBytes(1)[0]}.${randomBytes(1)[0]}`;
const MARKER = `e2e-marker-${run}`;

type Opts = { method?: string; body?: unknown; cookie?: string; origin?: string | null; headers?: Record<string, string>; raw?: string };

async function call(path: string, o: Opts = {}) {
  const headers: Record<string, string> = { "x-forwarded-for": ip, ...o.headers };
  if (o.body !== undefined || o.raw !== undefined) headers["content-type"] ??= "application/json";
  if (o.origin !== null && (o.method ?? "GET") !== "GET") headers.origin = o.origin ?? BASE;
  if (o.cookie) headers.cookie = o.cookie;
  return fetch(BASE + path, {
    method: o.method ?? "GET",
    headers,
    body: o.raw ?? (o.body === undefined ? undefined : JSON.stringify(o.body)),
    redirect: "manual",
  });
}

const json = async (res: Response) => (await res.json()) as Record<string, unknown>;

function sessionCookie(res: Response): { cookie: string; header: string } {
  const header = res.headers.getSetCookie().find((c) => c.startsWith("growtern_session="));
  assert.ok(header, "a session cookie is set");
  return { cookie: header.split(";")[0], header };
}

async function signUp(name: string, email: string, password: string) {
  const res = await call("/api/auth/sign-up", { method: "POST", body: { fullName: name, email, password, confirmPassword: password } });
  assert.equal(res.status, 201, await res.clone().text());
  return sessionCookie(res);
}

const users = {
  a: { name: `Ana Reyes ${run}`, email: `ana-${run}@e2e.test`, password: `ana-pass-${run}-1` },
  b: { name: `Ben Cruz ${run}`, email: `ben-${run}@e2e.test`, password: `ben-pass-${run}-1` },
  c: { name: `Cora Lim ${run}`, email: `cora-${run}@e2e.test`, password: `cora-pass-${run}-1` },
};
const cookies: Record<string, string> = {};

const ratings = { SD1: 4, SD2: 3, SD3: 4, SD4: 3, SD5: 2, SD6: 3, TS1: 2, TS2: 2, TS3: 3, TS4: 2, TS5: 4, TS6: 1, SA1: 3, SA2: 3, SA3: 2, SA4: 2, SA5: 3, DA1: 4, DA2: 3, DA3: 2, DA4: 3, DA5: 2 };
const entries = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i + 1, i % 4 === 0 ? "not_yet" : "1.75"]));

let reachable = false;

/** The study database from .env (null when it cannot be reached from the test). Closed in `after`. */
let dbPromise: Promise<import("@/lib/db/client").SqlClient | null> | null = null;
function testDb() {
  dbPromise ??= import("@/lib/db").then(({ getDb }) => getDb()).catch(() => null);
  return dbPromise;
}

describe(`HTTP privacy and workflow checks against ${BASE}`, () => {
  before(async () => {
    reachable = await fetch(`${BASE}/sign-in`).then((r) => r.ok).catch(() => false);
    if (!reachable) console.log(`! No server at ${BASE}. Start it with npm start, or set BASE_URL.`);
  });

  after(async () => {
    if (!reachable) return;
    // Remove the throwaway accounts that are still there (C is locked, so use the database).
    const repo = await import("@/lib/db/repo");
    const db = await testDb();
    if (!db) return;
    try {
      for (const u of Object.values(users)) {
        const account = await repo.findAccountByEmail(db, u.email);
        if (account) await db.transaction((tx) => repo.deleteAccountAndAnswers(tx, account.accountId));
      }
    } finally {
      await db.close();
    }
  });

  test("public pages load; the experts stay locked for visitors in study mode", async (t) => {
    if (!reachable) return t.skip("server not running");
    for (const path of ["/", "/assessment", "/career-path", "/explore", "/sign-in", "/sign-up"]) {
      assert.equal((await call(path)).status, 200, path);
    }
    const experts = await call("/experts");
    assert.equal(experts.status, 200);
    assert.match(await experts.text(), /Available after Questionnaire A/);
    assert.equal((await call("/api/experts/requests", { method: "POST", body: {} })).status, 401);
    for (const path of ["/", "/explore"]) {
      const page = await (await call(path)).text();
      assert.ok(!page.includes('href="/experts'), `no link to /experts on ${path}`);
    }
  });

  test("security headers are sent", async (t) => {
    if (!reachable) return t.skip("server not running");
    const res = await call("/");
    assert.match(res.headers.get("content-security-policy") ?? "", /frame-ancestors 'none'/);
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.ok(res.headers.get("referrer-policy"));
    assert.equal(res.headers.get("x-powered-by"), null);
    const page = await res.text();
    const sheets = [...page.matchAll(/href="(\/_next\/static\/[^"]+\.css)"/g)].map((m) => m[1]);
    assert.ok(sheets.length > 0, "the page links its stylesheets");
    const css = (await Promise.all(sheets.map(async (href) => (await call(href)).text()))).join("\n");
    assert.match(css, /@font-face/);
    assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(page + css), "fonts are self-hosted");
  });

  test("signed-out visitors are sent to sign-in, and the API refuses them", async (t) => {
    if (!reachable) return t.skip("server not running");
    for (const path of ["/dashboard", "/assessment/take", "/assessment/result", "/assessment/usability", "/reports/result"]) {
      const res = await call(path);
      assert.ok([303, 307, 308].includes(res.status), `${path} → ${res.status}`);
      assert.match(res.headers.get("location") ?? "", /\/sign-in\?redirect_url=/);
    }
    assert.deepEqual(await json(await call("/api/auth/session")), { account: null });
    assert.equal((await call("/api/questionnaire", { method: "PUT", body: { step: "part3", data: ratings } })).status, 401);
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", body: {} })).status, 401);
    assert.equal((await call("/api/account/export")).status, 401);
    assert.equal((await call("/api/account", { method: "PATCH", body: { fullName: "X Y" } })).status, 401);
  });

  test("sign-up checks the input and sets a safe session cookie", async (t) => {
    if (!reachable) return t.skip("server not running");
    const short = await call("/api/auth/sign-up", { method: "POST", body: { fullName: users.a.name, email: users.a.email, password: "short", confirmPassword: "short" } });
    assert.equal(short.status, 400);
    const { cookie, header } = await signUp(users.a.name, users.a.email, users.a.password);
    cookies.a = cookie;
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=lax/i);
    assert.match(header, /Path=\//);
    assert.match(header, /Max-Age=604800/);
    if (BASE.startsWith("http://")) assert.doesNotMatch(header, /Secure/i, "no Secure flag over plain HTTP (COOKIE_SECURE=auto)");
    assert.equal(cookie.split("=")[1].length, 43, "256-bit random token");
    const dup = await call("/api/auth/sign-up", { method: "POST", body: { fullName: "Someone Else", email: users.a.email.toUpperCase(), password: "another-pass-1", confirmPassword: "another-pass-1" } });
    assert.equal(dup.status, 409);
    const me = await json(await call("/api/auth/session", { cookie: cookies.a }));
    assert.deepEqual(me, { account: { email: users.a.email, name: users.a.name } });
  });

  test("requests from another site are refused (CSRF)", async (t) => {
    if (!reachable) return t.skip("server not running");
    const evil = "https://evil.example";
    assert.equal((await call("/api/auth/sign-up", { method: "POST", origin: evil, body: { fullName: "Eve", email: `eve-${run}@e2e.test`, password: "eve-pass-123", confirmPassword: "eve-pass-123" } })).status, 403);
    assert.equal((await call("/api/questionnaire", { method: "PUT", origin: evil, cookie: cookies.a, body: { step: "consent", data: {} } })).status, 403);
    assert.equal((await call("/api/account", { method: "DELETE", origin: null, headers: { "sec-fetch-site": "cross-site" }, cookie: cookies.a, body: { password: users.a.password } })).status, 403);
    assert.equal((await call("/api/questionnaire", { method: "PUT", cookie: cookies.a, headers: { "content-type": "text/plain" }, raw: JSON.stringify({ step: "consent", data: {} }) })).status, 415);
  });

  test("wrong e-mail and wrong password give the same answer; 5 wrong passwords lock the account", async (t) => {
    if (!reachable) return t.skip("server not running");
    await signUp(users.c.name, users.c.email, users.c.password);
    const unknown = await call("/api/auth/sign-in", { method: "POST", body: { email: `nobody-${run}@e2e.test`, password: users.c.password } });
    const wrong = await call("/api/auth/sign-in", { method: "POST", body: { email: users.c.email, password: "not-the-password" } });
    assert.equal(unknown.status, 401);
    assert.equal(wrong.status, 401);
    assert.deepEqual(await json(unknown), await json(wrong));
    for (let i = 0; i < 4; i++) assert.equal((await call("/api/auth/sign-in", { method: "POST", body: { email: users.c.email, password: `wrong-${i}-xx` } })).status, 401);
    const locked = await call("/api/auth/sign-in", { method: "POST", body: { email: users.c.email, password: users.c.password } });
    assert.equal(locked.status, 429, "locked even with the right password");
    assert.match(String((await json(locked)).error), /Try again in 1[45] minutes/);
  });

  test("forged session cookies are refused", async (t) => {
    if (!reachable) return t.skip("server not running");
    for (const forged of [`growtern_session=${randomBytes(32).toString("base64url")}`, `growtern_session=${randomUUID()}`, "growtern_session=1"]) {
      assert.deepEqual(await json(await call("/api/auth/session", { cookie: forged })), { account: null });
      const page = await call("/dashboard", { cookie: forged });
      assert.equal(page.status, 307);
      assert.match(page.headers.get("location") ?? "", /\/sign-in/);
      assert.equal((await call("/api/account/export", { cookie: forged })).status, 401);
    }
  });

  test("Questionnaire A from consent to Part V, with Part V locked until the results are viewed", async (t) => {
    if (!reachable) return t.skip("server not running");
    const put = (step: string, data: unknown) => call("/api/questionnaire", { method: "PUT", cookie: cookies.a, body: { step, data } });
    assert.equal((await put("part1", { status: "graduating", gradMonth: 6, gradYear: 2027 })).status, 400, "consent comes first");
    assert.equal((await put("consent", { eligibility: true, participation: false })).status, 400);
    assert.equal((await put("consent", { eligibility: true, participation: true, expertReview: true })).status, 200);
    const now = new Date();
    assert.equal((await put("part1", { status: "fresh_graduate", gradMonth: now.getMonth() + 1, gradYear: now.getFullYear() - 1, currentJob: "TS" })).status, 200);
    assert.equal((await put("part2", { challenges: ["C1", "C9"], challengesOther: MARKER, strategies: ["S6"], strategiesOther: "" })).status, 200);
    assert.equal((await put("part3", ratings)).status, 200);
    assert.equal((await put("part4", { entries, confirmed: true })).status, 200);

    assert.equal((await call("/api/questionnaire/usability", { method: "PUT", cookie: cookies.a, body: { sus: Array(10).fill(3), item11: 4 } })).status, 400, "Part V before submission");
    assert.equal((await call("/api/experts/requests", { method: "POST", cookie: cookies.a, body: {} })).status, 403, "experts locked before submission");
    assert.match(await (await call("/experts", { cookie: cookies.a })).text(), /Available after Questionnaire A/);
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", cookie: cookies.a, body: {} })).status, 200);
    assert.equal((await call("/api/experts/requests", { method: "POST", cookie: cookies.a, body: {} })).status, 400, "experts open after submission (unknown expert)");
    const expertsPage = await (await call("/experts", { cookie: cookies.a })).text();
    assert.ok(!expertsPage.includes("Available after Questionnaire A") && expertsPage.includes("Technical Support"), "the experts are listed");
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", cookie: cookies.a, body: {} })).status, 409, "one response per account");
    assert.equal((await put("part3", { ...ratings, SD1: 5 })).status, 409, "submitted answers are read-only");

    const result = await call("/assessment/result", { cookie: cookies.a });
    assert.equal(result.status, 200);
    const html = await result.text();
    assert.match(html, /Readiness ranking/);
    assert.match(html, /snapshot of your readiness/);
    assert.match(html, /Talk to an expert/);

    const early = await call("/assessment/usability", { cookie: cookies.a });
    assert.equal(early.status, 307, "Part V page waits for the results to be viewed");
    assert.equal((await call("/api/questionnaire/usability", { method: "PUT", cookie: cookies.a, body: { sus: Array(10).fill(3), item11: 4 } })).status, 400);
    assert.equal((await call("/api/questionnaire/viewed", { method: "POST", cookie: cookies.a, body: {} })).status, 200);
    assert.equal((await call("/assessment/usability", { cookie: cookies.a })).status, 200);
    assert.equal((await call("/api/questionnaire/usability", { method: "PUT", cookie: cookies.a, body: { sus: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2], item11: 4 } })).status, 200);
    assert.equal((await call("/api/questionnaire/usability", { method: "PUT", cookie: cookies.a, body: { sus: Array(10).fill(3), item11: 4 } })).status, 409);
  });

  test("another account cannot see or change these answers", async (t) => {
    if (!reachable) return t.skip("server not running");
    cookies.b = (await signUp(users.b.name, users.b.email, users.b.password)).cookie;
    const result = await call("/assessment/result", { cookie: cookies.b });
    assert.equal(result.status, 307, "B has no results, so B is sent to the questionnaire");
    const report = await call("/reports/result", { cookie: cookies.b });
    assert.equal(report.status, 404);
    const exportB = await (await call("/api/account/export", { cookie: cookies.b })).text();
    assert.ok(exportB.includes(users.b.email) && !exportB.includes(users.a.email) && !exportB.includes(MARKER));
    const dash = await (await call("/dashboard", { cookie: cookies.b })).text();
    assert.ok(!dash.includes(users.a.email) && !dash.includes(users.a.name));
    assert.equal((await call("/api/questionnaire", { method: "PUT", cookie: cookies.b, body: { step: "part3", data: ratings } })).status, 400, "B has no response of its own yet");

    // The old ID-based result and report addresses no longer exist, even for a signed-in user.
    assert.equal((await call(`/reports/${randomUUID()}`, { cookie: cookies.b })).status, 404);
    assert.equal((await call(`/assessment/result/${randomUUID()}`, { cookie: cookies.b })).status, 404);

    const reportA = await call("/reports/result", { cookie: cookies.a });
    assert.equal(reportA.status, 200);
    assert.equal(reportA.headers.get("cache-control"), "no-store");
    assert.match(reportA.headers.get("content-security-policy") ?? "", /default-src 'none'/);
    const reportHtml = await reportA.text();
    assert.ok(!reportHtml.includes(users.a.name) && !reportHtml.includes(users.a.email), "the report carries no name or e-mail");
    const exportA = await call("/api/account/export", { cookie: cookies.a });
    assert.equal(exportA.headers.get("cache-control"), "no-store");
    assert.ok((await exportA.text()).includes(MARKER), "the owner can download their own answers");
  });

  test("the database stores answers encrypted, passwords hashed and only hashes of session tokens", async (t) => {
    if (!reachable) return t.skip("server not running");
    const db = await testDb();
    if (!db) return t.skip("database settings in .env are not usable from the test");
    {
      const accounts = await db.query("SELECT account_id, password_hash FROM growtern.accounts WHERE email = @email", { email: users.a.email });
      assert.equal(accounts.length, 1);
      assert.match(String(accounts[0].password_hash), /^scrypt\$32768\$8\$3\$/);
      const sessions = await db.query("SELECT token_hash FROM growtern.sessions WHERE account_id = @id", { id: String(accounts[0].account_id) });
      const token = cookies.a.split("=")[1];
      assert.ok(sessions.length > 0 && sessions.every((s) => /^[0-9a-f]{64}$/.test(String(s.token_hash)) && s.token_hash !== token));
      const links = await db.query("SELECT respondent_id FROM growtern.respondent_links WHERE account_id = @id", { id: String(accounts[0].account_id) });
      const responses = await db.query("SELECT * FROM growtern.responses WHERE respondent_id = @id", { id: String(links[0].respondent_id) });
      const raw = JSON.stringify(responses[0]);
      assert.ok(!raw.includes(MARKER) && !raw.includes("fresh_graduate") && !raw.includes(users.a.email), "no answer or e-mail in clear");
      assert.match(String(responses[0].answers_enc), /^v1\./);
      assert.match(String(responses[0].results_enc), /^v1\./);
      assert.ok(!Object.keys(responses[0]).some((k) => /email|name|account/.test(k)), "responses has no account columns");
    }
  });

  test("sign-out ends the session on the server", async (t) => {
    if (!reachable) return t.skip("server not running");
    const res = await call("/api/auth/session", { method: "DELETE", cookie: cookies.a });
    assert.equal(res.status, 200);
    assert.match(res.headers.getSetCookie().join(";"), /growtern_session=;.*Max-Age=0/i);
    assert.deepEqual(await json(await call("/api/auth/session", { cookie: cookies.a })), { account: null }, "the old cookie no longer works");
  });

  test("withdrawal deletes the answers; deleting the account ends everything", async (t) => {
    if (!reachable) return t.skip("server not running");
    assert.equal((await call("/api/questionnaire", { method: "PUT", cookie: cookies.b, body: { step: "consent", data: { eligibility: true, participation: true } } })).status, 200);
    assert.equal((await call("/api/questionnaire/withdraw", { method: "POST", cookie: cookies.b, body: { action: "withdraw", password: "wrong-password" } })).status, 401);
    assert.equal((await call("/api/questionnaire/withdraw", { method: "POST", cookie: cookies.b, body: { action: "withdraw", password: users.b.password } })).status, 200);
    const data = JSON.parse(await (await call("/api/account/export", { cookie: cookies.b })).text());
    assert.equal(data.study, null);
    assert.equal((await call("/api/account", { method: "DELETE", cookie: cookies.b, body: { password: "wrong-password" } })).status, 401);
    assert.equal((await call("/api/account", { method: "DELETE", cookie: cookies.b, body: { password: users.b.password } })).status, 200);
    assert.deepEqual(await json(await call("/api/auth/session", { cookie: cookies.b })), { account: null });
    assert.equal((await call("/api/auth/sign-in", { method: "POST", body: { email: users.b.email, password: users.b.password } })).status, 401);
  });
});
