/**
 * End-to-end checks of accounts, privacy and the Questionnaire A workflow on a real
 * database: an embedded PostgreSQL always, and SQL Server when TEST_MSSQL=1.
 */
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.DATA_ENCRYPTION_KEY = randomBytes(32).toString("base64");

import type { SqlClient } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import * as auth from "@/lib/auth/core";
import * as study from "@/lib/study/service";
import { normalizeAnswers, ValidationError } from "@/lib/study/validate";
import { COMPETENCY_CODES } from "@/data/study/pathways";
import { COURSE_NUMBERS } from "@/data/study/courses";
import provisional from "@/data/study/model.provisional.json";
import type { StudyModel } from "@/data/study/model";
import { dropMssqlDatabase, mssqlClient, mssqlEnabled, pgliteClient } from "./helpers/db";

const pilotModel = provisional as StudyModel;
const finalModel: StudyModel = { ...pilotModel, kind: "final", version: "final-test" };
const ctx = (over: Partial<study.StudyContext> = {}): study.StudyContext => ({
  phase: "pilot",
  model: pilotModel,
  modelChecksum: "a".repeat(64),
  withdrawalOpen: true,
  ...over,
});

const ratings = Object.fromEntries(COMPETENCY_CODES.map((c, i) => [c, (i % 5) + 1]));
const grades = Object.fromEntries(COURSE_NUMBERS.map((n) => [n, n % 3 === 0 ? "not_yet" : "1.75"]));
const now = new Date("2026-11-29T08:00:00Z");
const profile = { status: "graduating", gradMonth: 7, gradYear: 2027, currentJob: null };
const consent = { eligibility: true, participation: true, expertReview: true };

/** An account without study data (auth tests). */
async function newAccount(db: SqlClient, email: string, password = "pilot-pass-123") {
  return auth.signUp(db, { fullName: "Test Person", email, password, confirmPassword: password }, now);
}

/** Sign-up as on the form: the account, the consent and Part I together. */
async function newRespondent(db: SqlClient, email: string, c = ctx(), password = "pilot-pass-123") {
  return study.signUpRespondent(db, { account: { fullName: "Test Person", email, password, confirmPassword: password }, consent, profile }, c, now);
}

/** Part II (grades), then Part III (self-ratings). */
async function completeParts(db: SqlClient, accountId: string) {
  await study.savePart(db, accountId, "grades", { entries: grades, confirmed: true }, now);
  await study.savePart(db, accountId, "selfRatings", ratings, now);
}

function suite(name: string, make: () => Promise<{ db: SqlClient; cleanup: () => Promise<void> }>) {
  describe(name, () => {
    let db: SqlClient;
    let cleanup: () => Promise<void>;
    before(async () => {
      ({ db, cleanup } = await make());
    });
    after(async () => {
      await cleanup();
    });

    test("sign-up checks the name, e-mail and password, and refuses a second account for the same e-mail", async () => {
      await assert.rejects(auth.signUp(db, { fullName: "A", email: "a@test.local", password: "longenough", confirmPassword: "longenough" }), /full name/);
      await assert.rejects(auth.signUp(db, { fullName: "Ana Reyes", email: "nope", password: "longenough", confirmPassword: "longenough" }), /valid e-mail/);
      await assert.rejects(auth.signUp(db, { fullName: "Ana Reyes", email: "a@test.local", password: "short", confirmPassword: "short" }), /at least 8/);
      await assert.rejects(auth.signUp(db, { fullName: "Ana Reyes", email: "a@test.local", password: "longenough", confirmPassword: "different" }), /do not match/);
      const s = await newAccount(db, "Ana@Test.local");
      assert.equal(s.account.email, "ana@test.local");
      await assert.rejects(newAccount(db, "ana@test.local"), (e: unknown) => e instanceof auth.AuthError && e.status === 409);
    });

    test("sign-in needs the right password; wrong e-mail and wrong password give the same message", async () => {
      await newAccount(db, "ben@test.local", "ben-password-1");
      const ok = await auth.signIn(db, { email: "BEN@test.local", password: "ben-password-1" }, now);
      assert.equal(ok.account.email, "ben@test.local");
      const wrongPw = await auth.signIn(db, { email: "ben@test.local", password: "nope-nope" }, now).catch((e) => e);
      const wrongEmail = await auth.signIn(db, { email: "nobody@test.local", password: "ben-password-1" }, now).catch((e) => e);
      assert.equal(wrongPw.message, wrongEmail.message);
      assert.equal(wrongPw.status, 401);
    });

    test("five wrong passwords lock the account for 15 minutes", async () => {
      await newAccount(db, "cora@test.local", "cora-password-1");
      for (let i = 0; i < 5; i++) await auth.signIn(db, { email: "cora@test.local", password: "bad-password" }, now).catch(() => undefined);
      const locked = await auth.signIn(db, { email: "cora@test.local", password: "cora-password-1" }, now).catch((e) => e);
      assert.equal(locked.status, 429);
      const later = new Date(now.getTime() + 16 * 60000);
      const ok = await auth.signIn(db, { email: "cora@test.local", password: "cora-password-1" }, later);
      assert.equal(ok.account.email, "cora@test.local");
    });

    test("sessions: only the real token works, it expires, and sign-out ends it", async () => {
      const s = await newAccount(db, "dina@test.local");
      assert.equal((await auth.accountForToken(db, s.token, now))?.email, "dina@test.local");
      assert.equal(await auth.accountForToken(db, s.account.accountId, now), null, "an account ID is not a session");
      assert.equal(await auth.accountForToken(db, randomBytes(32).toString("base64url"), now), null);
      const rows = await db.query("SELECT token_hash FROM growtern.sessions");
      assert.ok(rows.every((r) => String(r.token_hash).trim() !== s.token), "the raw token is never stored");
      assert.equal(await auth.accountForToken(db, s.token, new Date(now.getTime() + 8 * 86400000)), null, "expired after 7 days");
      await auth.signOut(db, s.token);
      assert.equal(await auth.accountForToken(db, s.token, now), null);
    });

    test("changing the password signs out the other sessions", async () => {
      const first = await newAccount(db, "eli@test.local", "eli-password-1");
      const second = await auth.signIn(db, { email: "eli@test.local", password: "eli-password-1" }, now);
      const changed = await auth.changePassword(db, first.account.accountId, { currentPassword: "eli-password-1", newPassword: "eli-password-2", confirmPassword: "eli-password-2" }, now);
      assert.equal(await auth.accountForToken(db, first.token, now), null);
      assert.equal(await auth.accountForToken(db, second.token, now), null);
      assert.ok(await auth.accountForToken(db, changed.token, now));
      await assert.rejects(auth.signIn(db, { email: "eli@test.local", password: "eli-password-1" }, now));
    });

    test("sign-up stores the account, the consent and Part I together, or nothing", async () => {
      const account = (email: string) => ({ fullName: "Fe Santos", email, password: "pilot-pass-123", confirmPassword: "pilot-pass-123" });
      const count = async () => (await repo.countRows(db)).accounts;
      const before = await count();
      await assert.rejects(
        study.signUpRespondent(db, { account: account("fe0@test.local"), consent: { eligibility: true, participation: false }, profile }, ctx(), now),
        (e: unknown) => e instanceof ValidationError && e.part === "consent" && /required boxes/.test(e.message),
      );
      await assert.rejects(
        study.signUpRespondent(db, { account: account("fe0@test.local"), consent, profile: { status: "fresh_graduate", gradMonth: 1, gradYear: 2024 } }, ctx(), now),
        (e: unknown) => e instanceof ValidationError && e.part === "profile" && /last 12 months/.test(e.message),
      );
      await assert.rejects(study.signUpRespondent(db, { account: { ...account("fe0@test.local"), password: "short", confirmPassword: "short" }, consent, profile }, ctx(), now), /at least 8/);
      assert.equal(await count(), before, "no account without a valid consent, Part I and account details");

      const s = await study.signUpRespondent(db, { account: account("fe@test.local"), consent: { ...consent, expertReview: false }, profile }, ctx(), now);
      const state = await study.loadState(db, s.account.accountId);
      assert.equal(state?.row.status, "in_progress");
      assert.equal(state?.row.expertReviewConsent, false);
      assert.equal(state?.row.consentVersion, "pilot-2026-11-v2");
      assert.equal(state?.answers.profile?.gradYear, 2027);
      assert.ok(state?.row.profileSavedAt, "Part I is saved with the account");
      await assert.rejects(study.startResponse(db, s.account.accountId, { consent, profile }, ctx(), now), /already saved/);
      await assert.rejects(newRespondent(db, "FE@test.local"), (e: unknown) => e instanceof auth.AuthError && e.status === 409);
      assert.equal(await count(), before + 1);
    });

    test("Questionnaire A: Part I with the account, Part II, Part III, submit, results, Part IV", async () => {
      const s = await newAccount(db, "fe2@test.local");
      const id = s.account.accountId;
      await assert.rejects(study.savePart(db, id, "grades", { entries: grades, confirmed: true }, now), /consent and fill in Part I/);
      await study.startResponse(db, id, { consent: { ...consent, expertReview: false }, profile }, ctx(), now);
      await assert.rejects(study.savePart(db, id, "profile", { status: "fresh_graduate", gradMonth: 1, gradYear: 2024 }, now), /last 12 months/);
      await study.savePart(db, id, "profile", { ...profile, gradMonth: 6 }, now);
      await study.savePart(db, id, "grades", { entries: grades, confirmed: false }, now);
      await study.savePart(db, id, "selfRatings", { SD1: 4 }, now);
      await assert.rejects(study.submit(db, id, ctx(), now), /Part II confirmation box; Part III \(21 competencies not rated\)/);
      await study.savePart(db, id, "selfRatings", ratings, now);
      await study.savePart(db, id, "grades", { entries: {}, confirmed: true }, now);
      const result = await study.submit(db, id, ctx(), now);
      assert.equal(result.pathways.length, 4);
      assert.equal(result.modelKind, "provisional");
      assert.ok(result.recommended.length >= 1);
      await assert.rejects(study.submit(db, id, ctx(), now), /already submitted/);
      await assert.rejects(study.savePart(db, id, "selfRatings", ratings, now), /already submitted/);
      await assert.rejects(study.savePart(db, id, "profile", profile, now), /already submitted/);
      await assert.rejects(study.saveUsability(db, id, { sus: Array(10).fill(3), item11: 4 }, now), /View your results first/);
      await study.markViewed(db, id, now);
      await assert.rejects(study.saveUsability(db, id, { sus: [1, 2, 3], item11: 4 }, now), /all 10/);
      await study.saveUsability(db, id, { sus: [4, 2, 4, 2, 4, 2, 4, 2, 4, 2], item11: 5 }, now);
      await assert.rejects(study.saveUsability(db, id, { sus: Array(10).fill(3), item11: 4 }, now), /already answered/);
      const state = await study.loadState(db, id);
      assert.equal(state?.row.status, "completed");
      assert.equal(state?.answers.profile?.gradMonth, 6, "Part I can be corrected until submission");
      assert.deepEqual(state?.answers.usability?.sus, [4, 2, 4, 2, 4, 2, 4, 2, 4, 2]);
      assert.ok(state?.row.gradesSavedAt && state.row.selfRatingsSavedAt && state.row.submittedAt);
    });

    test("records saved before the renumbering are read with the new part names", () => {
      const legacy = { consent: { eligibility: true }, part1: profile, part2: { challenges: ["C1"] }, part3: { SD1: 4 }, part4: { entries: { 1: "1.75" }, confirmed: true }, part5: { sus: [3], item11: 4 } };
      const a = normalizeAnswers(legacy);
      assert.deepEqual(Object.keys(a).sort(), ["consent", "grades", "profile", "selfRatings", "usability"]);
      assert.equal(a.selfRatings?.SD1, 4);
      assert.equal(a.grades?.entries[1], "1.75");
      assert.ok(!("part2" in a), "the removed Challenges and Strategies part is left out");
    });

    test("answers are encrypted at rest and account details are stored apart from them", async () => {
      const s = await newRespondent(db, "gia@test.local");
      await completeParts(db, s.account.accountId);
      await study.submit(db, s.account.accountId, ctx(), now);
      const respondentId = (await repo.findRespondentId(db, s.account.accountId))!;
      const raw = await db.query("SELECT * FROM growtern.responses WHERE respondent_id = @id", { id: respondentId });
      const blob = JSON.stringify(raw[0]);
      // Only strings that cannot occur in base64 by chance (they contain @, ., spaces or quotes).
      for (const leak of ["gia@test.local", "Test Person", "\"graduating\"", "\"SD1\"", "\"1.75\"", "gradYear"]) assert.ok(!blob.includes(leak), `responses row leaks ${leak}`);
      const columns = Object.keys(raw[0]).map((k) => k.toLowerCase());
      for (const c of ["email", "full_name", "account_id"]) assert.ok(!columns.includes(c), `responses has column ${c}`);
      assert.notEqual(respondentId, s.account.accountId, "the UUID is not the account ID");
      const accountRow = await db.query("SELECT * FROM growtern.accounts WHERE account_id = @id", { id: s.account.accountId });
      assert.ok(!JSON.stringify(accountRow[0]).includes("graduating"), "Part I is not stored with the account details");
    });

    test("one account cannot read or change another account's answers", async () => {
      const a = await newRespondent(db, "hana@test.local");
      const b = await newAccount(db, "ivo@test.local");
      await completeParts(db, a.account.accountId);
      assert.equal(await study.loadState(db, b.account.accountId), null);
      await assert.rejects(study.savePart(db, b.account.accountId, "selfRatings", ratings, now), /consent and fill in Part I/);
      await assert.rejects(study.submit(db, b.account.accountId, ctx(), now), /consent and fill in Part I/);
      const exported = await study.exportMyData(db, b.account.accountId);
      assert.equal(exported.study, null);
      assert.equal(exported.account.email, "ivo@test.local");
      const own = await study.exportMyData(db, a.account.accountId);
      assert.equal(own.study?.answers.profile?.gradYear, 2027);
    });

    test("main phase needs the final model and refuses a changed model", async () => {
      const a = await newRespondent(db, "jo@test.local", ctx({ phase: "main" }));
      await completeParts(db, a.account.accountId);
      await assert.rejects(study.submit(db, a.account.accountId, ctx({ phase: "main" }), now), /not open yet/);
      await study.submit(db, a.account.accountId, ctx({ phase: "main", model: finalModel, modelChecksum: "b".repeat(64) }), now);
      const b = await newRespondent(db, "kai@test.local", ctx({ phase: "main" }));
      await completeParts(db, b.account.accountId);
      await assert.rejects(
        study.submit(db, b.account.accountId, ctx({ phase: "main", model: finalModel, modelChecksum: "c".repeat(64) }), now),
        /model changed/,
      );
    });

    test("withdrawal deletes the answers (and is closed once analysis starts)", async () => {
      const a = await newRespondent(db, "lea@test.local");
      await completeParts(db, a.account.accountId);
      await assert.rejects(study.withdraw(db, a.account.accountId, ctx({ withdrawalOpen: false })), /analysis has started/);
      const respondentId = (await repo.findRespondentId(db, a.account.accountId))!;
      await study.withdraw(db, a.account.accountId, ctx());
      assert.equal(await study.loadState(db, a.account.accountId), null);
      assert.equal(await repo.findResponse(db, respondentId), null);
      assert.equal(await repo.findRespondentId(db, a.account.accountId), null, "the link goes with the answers");
      assert.ok(await repo.findAccount(db, a.account.accountId), "the account itself stays");
      await study.startResponse(db, a.account.accountId, { consent, profile }, ctx(), now);
      assert.equal((await study.loadState(db, a.account.accountId))?.answers.profile?.status, "graduating", "a withdrawn account can start again");
    });

    test("deleting the account removes the answers, link and sessions", async () => {
      const a = await newRespondent(db, "mia@test.local", ctx(), "mia-password-1");
      await completeParts(db, a.account.accountId);
      const respondentId = (await repo.findRespondentId(db, a.account.accountId))!;
      await assert.rejects(auth.deleteAccount(db, a.account.accountId, "wrong-password"), /incorrect/);
      await auth.deleteAccount(db, a.account.accountId, "mia-password-1");
      assert.equal(await repo.findAccount(db, a.account.accountId), null);
      assert.equal(await repo.findResponse(db, respondentId), null);
      assert.equal(await auth.accountForToken(db, a.token, now), null);
    });

    test("after analysis starts, deleting the account keeps the answers but removes every link to the person", async () => {
      const a = await newRespondent(db, "noel@test.local", ctx(), "noel-password-1");
      await completeParts(db, a.account.accountId);
      await study.submit(db, a.account.accountId, ctx(), now);
      const respondentId = (await repo.findRespondentId(db, a.account.accountId))!;
      await auth.deleteAccount(db, a.account.accountId, "noel-password-1", { keepResponses: true });
      assert.equal(await repo.findAccount(db, a.account.accountId), null);
      assert.equal(await auth.accountForToken(db, a.token, now), null);
      assert.ok(await repo.findResponse(db, respondentId), "the answers stay in the study data");
      assert.ok(!(await repo.listLinks(db)).some((l) => l.respondentId === respondentId), "no link to an account is left");
    });

    test("pilot data can be deleted without touching main-phase data", async () => {
      const p = await newRespondent(db, "nia@test.local", ctx({ phase: "pilot" }));
      await completeParts(db, p.account.accountId);
      const before = (await repo.listResponses(db)).filter((r) => r.phase === "main").length;
      await repo.deletePilotResponses(db);
      const rows = await repo.listResponses(db);
      assert.equal(rows.filter((r) => r.phase === "pilot").length, 0);
      assert.equal(rows.filter((r) => r.phase === "main").length, before);
    });
  });
}

suite("embedded PostgreSQL (same schema as Supabase)", async () => {
  const db = await pgliteClient();
  return { db, cleanup: () => db.close() };
});

if (mssqlEnabled) {
  suite("Microsoft SQL Server", async () => {
    const { client, database } = await mssqlClient();
    return {
      db: client,
      cleanup: async () => {
        await client.close();
        await dropMssqlDatabase(database);
      },
    };
  });
}
