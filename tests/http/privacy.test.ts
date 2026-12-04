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
/** A second client address, so that the extra sign-up checks stay within the limit of 5 sign-ups a minute per client. */
const ip2 = ip.replace(/\d+$/, (last) => String((Number(last) + 1) % 256));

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

/** Graduation month and year k months before now (negative k: in the future). */
function monthsAgo(k: number) {
  const d = new Date();
  const m = d.getFullYear() * 12 + d.getMonth() - k;
  return { gradYear: Math.floor(m / 12), gradMonth: (m % 12) + 1 };
}
const consent = { eligibility: true, participation: true, expertReview: true };
const profiles = {
  freshGraduate: { status: "fresh_graduate", ...monthsAgo(6), currentJob: "TS" },
  graduating: { status: "graduating", ...monthsAgo(-6), currentJob: null },
};

/** The sign-up form: the account, the consent and Part I, sent together. */
async function signUp(name: string, email: string, password: string, profile: Record<string, unknown> = profiles.graduating) {
  const res = await call("/api/auth/sign-up", { method: "POST", body: { fullName: name, email, password, confirmPassword: password, consent, profile } });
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

  test("public pages load; the Experts page and its API are hidden in study mode", async (t) => {
    if (!reachable) return t.skip("server not running");
    for (const path of ["/", "/assessment", "/career-path", "/explore", "/sign-in", "/sign-up"]) {
      assert.equal((await call(path)).status, 200, path);
    }
    assert.equal((await call("/experts")).status, 404);
    assert.equal((await call("/api/experts/requests", { method: "POST", body: {} })).status, 404);
    const home = await (await call("/")).text();
    assert.ok(!home.includes('href="/experts'), "no link to /experts on the home page");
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
    assert.equal((await call("/api/questionnaire", { method: "PUT", body: { step: "selfRatings", data: ratings } })).status, 401);
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", body: {} })).status, 401);
    assert.equal((await call("/api/account/export")).status, 401);
    assert.equal((await call("/api/account", { method: "PATCH", body: { fullName: "X Y" } })).status, 401);
  });

  test("sign-up checks the input and sets a safe session cookie", async (t) => {
    if (!reachable) return t.skip("server not running");
    const account = { fullName: users.a.name, email: users.a.email, password: users.a.password, confirmPassword: users.a.password };
    const short = await call("/api/auth/sign-up", { method: "POST", body: { ...account, password: "short", confirmPassword: "short", consent, profile: profiles.freshGraduate } });
    assert.equal(short.status, 400);
    const other = { "x-forwarded-for": ip2 };
    const noConsent = await call("/api/auth/sign-up", { method: "POST", headers: other, body: { ...account, profile: profiles.freshGraduate } });
    assert.equal(noConsent.status, 400);
    assert.equal((await json(noConsent)).part, "consent", "the error names the step of the form");
    const badProfile = await call("/api/auth/sign-up", { method: "POST", headers: other, body: { ...account, consent, profile: { ...profiles.freshGraduate, ...monthsAgo(30) } } });
    assert.equal(badProfile.status, 400);
    assert.equal((await json(badProfile)).part, "profile");
    assert.equal((await call("/api/auth/sign-in", { method: "POST", body: { email: users.a.email, password: users.a.password } })).status, 401, "no account was created");
    const { cookie, header } = await signUp(users.a.name, users.a.email, users.a.password, profiles.freshGraduate);
    cookies.a = cookie;
    assert.match(header, /HttpOnly/i);
    assert.match(header, /SameSite=lax/i);
    assert.match(header, /Path=\//);
    assert.match(header, /Max-Age=604800/);
    if (BASE.startsWith("http://")) assert.doesNotMatch(header, /Secure/i, "no Secure flag over plain HTTP (COOKIE_SECURE=auto)");
    assert.equal(cookie.split("=")[1].length, 43, "256-bit random token");
    const dup = await call("/api/auth/sign-up", {
      method: "POST",
      body: { fullName: "Someone Else", email: users.a.email.toUpperCase(), password: "another-pass-1", confirmPassword: "another-pass-1", consent, profile: profiles.graduating },
    });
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

  test("Questionnaire A: Part I with the account, then Parts II and III, results, and Part IV locked until the results are viewed", async (t) => {
    if (!reachable) return t.skip("server not running");
    const put = (step: string, data: unknown) => call("/api/questionnaire", { method: "PUT", cookie: cookies.a, body: { step, data } });
    assert.equal((await put("start", { consent, profile: profiles.freshGraduate })).status, 409, "the consent and Part I came with the account");
    assert.equal((await put("part2", { challenges: ["C1"] })).status, 400, "the Challenges and Strategies part no longer exists");
    assert.equal((await put("grades", { entries, confirmed: true })).status, 200);
    assert.equal((await put("selfRatings", ratings)).status, 200);

    assert.equal((await call("/api/questionnaire/usability", { method: "PUT", cookie: cookies.a, body: { sus: Array(10).fill(3), item11: 4 } })).status, 400, "Part IV before submission");
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", cookie: cookies.a, body: {} })).status, 200);
    assert.equal((await call("/api/questionnaire/submit", { method: "POST", cookie: cookies.a, body: {} })).status, 409, "one response per account");
    assert.equal((await put("selfRatings", { ...ratings, SD1: 5 })).status, 409, "submitted answers are read-only");
    assert.equal((await put("profile", profiles.freshGraduate)).status, 409);

    const result = await call("/assessment/result", { cookie: cookies.a });
    assert.equal(result.status, 200);
    const html = await result.text();
    assert.match(html, /Recommended career pathway/);
    assert.match(html, /Entry-level roles/);
    assert.match(html, /Readiness ranking/);
    assert.match(html, /snapshot of your readiness/);

    const early = await call("/assessment/usability", { cookie: cookies.a });
    assert.equal(early.status, 307, "Part IV page waits for the results to be viewed");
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
    assert.ok(exportB.includes(users.b.email) && !exportB.includes(users.a.email) && !exportB.includes("fresh_graduate"));
    const dash = await (await call("/dashboard", { cookie: cookies.b })).text();
    assert.ok(!dash.includes(users.a.email) && !dash.includes(users.a.name));
    // B's drafts go to B's own response only.
    assert.equal((await call("/api/questionnaire", { method: "PUT", cookie: cookies.b, body: { step: "selfRatings", data: { SD1: 1 } } })).status, 200);
    const ownB = JSON.parse(await (await call("/api/account/export", { cookie: cookies.b })).text());
    assert.equal(ownB.study.answers.selfRatings.SD1, 1);
    const stillA = JSON.parse(await (await call("/api/account/export", { cookie: cookies.a })).text());
    assert.equal(stillA.study.answers.selfRatings.SD1, ratings.SD1, "A's answers are unchanged");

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
    const ownA = JSON.parse(await exportA.text());
    assert.equal(ownA.study.answers.profile.status, "fresh_graduate", "the owner can download their own answers");
    assert.equal(ownA.study.answers.grades.entries["2"], "1.75");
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
      assert.ok(!raw.includes("fresh_graduate") && !raw.includes("gradYear") && !raw.includes(users.a.email), "no answer or e-mail in clear");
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
    assert.equal((await call("/api/questionnaire/withdraw", { method: "POST", cookie: cookies.b, body: { action: "withdraw", password: "wrong-password" } })).status, 401);
    assert.equal((await call("/api/questionnaire/withdraw", { method: "POST", cookie: cookies.b, body: { action: "withdraw", password: users.b.password } })).status, 200);
    const data = JSON.parse(await (await call("/api/account/export", { cookie: cookies.b })).text());
    assert.equal(data.study, null);
    const restart = { step: "start", data: { consent, profile: profiles.graduating } };
    assert.equal((await call("/api/questionnaire", { method: "PUT", cookie: cookies.b, body: restart })).status, 200, "after a withdrawal the account can start again");
    assert.equal((await call("/api/account", { method: "DELETE", cookie: cookies.b, body: { password: "wrong-password" } })).status, 401);
    assert.equal((await call("/api/account", { method: "DELETE", cookie: cookies.b, body: { password: users.b.password } })).status, 200);
    assert.deepEqual(await json(await call("/api/auth/session", { cookie: cookies.b })), { account: null });
    assert.equal((await call("/api/auth/sign-in", { method: "POST", body: { email: users.b.email, password: users.b.password } })).status, 401);
  });
});
