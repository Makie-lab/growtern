/**
 * Questionnaire A workflow (Chapter 3, Section 3.5, Phase 2), without Next.js dependencies.
 *
 * consent and Part I (profile), given when the account is created → Part II (grades) →
 * Part III (self-ratings) → submit (results computed and stored) → results viewed →
 * Part IV (SUS and item 11). One response per account; Parts I to III can be edited until
 * they are submitted. Answers and results are encrypted with the respondent's UUID as
 * associated data, so a value cannot be moved to another row.
 */
import { randomUUID } from "node:crypto";
import type { SqlClient, SqlExecutor } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import { signUp, type SessionResult } from "@/lib/auth/core";
import { decryptJson, encryptJson } from "@/lib/security/crypto";
import { CONSENT_VERSION, PILOT_CONSENT_VERSION } from "@/data/study/consent";
import type { CourseEntry } from "@/data/study/courses";
import type { CompetencyCode } from "@/data/study/pathways";
import type { StudyModel } from "@/data/study/model";
import { scoreRespondent, type CourseEntries, type Ratings, type RespondentResult } from "./scoring";
import {
  checkConsent,
  checkGrades,
  checkProfile,
  checkSelfRatings,
  checkUsability,
  missingForSubmit,
  normalizeAnswers,
  ValidationError,
  type Answers,
  type ConsentAnswers,
  type ProfileAnswers,
} from "./validate";

export class StudyError extends Error {
  constructor(
    message: string,
    readonly status = 409,
  ) {
    super(message);
    this.name = "StudyError";
  }
}

export interface StudyContext {
  phase: "pilot" | "main";
  model: StudyModel;
  modelChecksum: string;
  withdrawalOpen: boolean;
  /** Placeholder mode (placeholder database only): the placeholder model may score main-phase responses. */
  placeholder?: boolean;
}

export interface StoredResults {
  result: RespondentResult;
  submittedPhase: "pilot" | "main";
}

export interface RespondentState {
  respondentId: string;
  row: repo.ResponseRow;
  answers: Answers;
  results: StoredResults | null;
}

const answersContext = (id: string) => `growtern:answers:${id}`;
const resultsContext = (id: string) => `growtern:results:${id}`;

const NO_PROFILE = "Give your consent and fill in Part I (Demographic Profile) first.";

/** Decrypt one stored response (researcher tools: export and profile cards). */
export function decryptResponse(row: repo.ResponseRow): { answers: Answers; results: StoredResults | null } {
  return {
    answers: normalizeAnswers(decryptJson<unknown>(row.answersEnc, answersContext(row.respondentId))),
    results: row.resultsEnc ? decryptJson<StoredResults>(row.resultsEnc, resultsContext(row.respondentId)) : null,
  };
}

export async function loadState(db: SqlExecutor, accountId: string): Promise<RespondentState | null> {
  const respondentId = await repo.findRespondentId(db, accountId);
  if (!respondentId) return null;
  const row = await repo.findResponse(db, respondentId);
  if (!row) return null;
  return { respondentId, row, ...decryptResponse(row) };
}

interface Start {
  consent: ConsentAnswers;
  profile: ProfileAnswers;
}

/** Check the consent and Part I together (they are given together, before the test). */
function checkStart(input: { consent: unknown; profile: unknown }, ctx: StudyContext, now: Date): Start {
  const consent = checkConsent(input.consent);
  const profile = checkProfile(input.profile, now);
  const version = ctx.phase === "pilot" ? PILOT_CONSENT_VERSION : CONSENT_VERSION;
  return { consent: { ...consent, version, at: now.toISOString() }, profile };
}

async function insertStart(db: SqlExecutor, accountId: string, start: Start, ctx: StudyContext, now: Date) {
  if (await repo.findRespondentId(db, accountId)) throw new StudyError("Your consent and Part I are already saved.");
  const respondentId = randomUUID();
  const answers: Answers = { consent: start.consent, profile: start.profile };
  await repo.insertResponse(db, {
    respondentId,
    accountId,
    phase: ctx.phase,
    consentVersion: start.consent.version,
    expertReviewConsent: start.consent.expertReview,
    answersEnc: encryptJson(answers, answersContext(respondentId)),
    now,
  });
}

/**
 * Sign-up: the account, the consent and Part I in one transaction. The consent and Part I
 * are checked first, in the order of the form; nothing is stored if any part is invalid.
 */
export async function signUpRespondent(
  db: SqlClient,
  input: { account: { fullName: unknown; email: unknown; password: unknown; confirmPassword: unknown }; consent: unknown; profile: unknown },
  ctx: StudyContext,
  now = new Date(),
): Promise<SessionResult> {
  const start = checkStart(input, ctx, now);
  return signUp(db, input.account, now, (tx, accountId) => insertStart(tx, accountId, start, ctx, now));
}

/** Consent and Part I for an account that has no response (for example after a withdrawal). */
export async function startResponse(db: SqlClient, accountId: string, input: { consent: unknown; profile: unknown }, ctx: StudyContext, now = new Date()) {
  const start = checkStart(input, ctx, now);
  await db.transaction((tx) => insertStart(tx, accountId, start, ctx, now));
}

export type DraftPart = repo.DraftPart;

/** Save one part as a draft: Part I (profile, corrections), Part II (grades) or Part III (self-ratings). */
export async function savePart(db: SqlClient, accountId: string, part: DraftPart, input: unknown, now = new Date()) {
  const state = await loadState(db, accountId);
  if (!state) throw new StudyError(NO_PROFILE, 400);
  if (state.row.status !== "in_progress") throw new StudyError("Your answers were already submitted and can no longer be changed.");
  const answers: Answers = { ...state.answers };
  if (part === "profile") answers.profile = checkProfile(input, now);
  if (part === "grades") {
    const g = checkGrades(input);
    answers.grades = { entries: { ...answers.grades?.entries, ...g.entries }, confirmed: g.confirmed };
  }
  if (part === "selfRatings") answers.selfRatings = { ...answers.selfRatings, ...checkSelfRatings(input) };
  const changed = await repo.saveDraft(db, state.respondentId, part, encryptJson(answers, answersContext(state.respondentId)), now);
  if (changed !== 1) throw new StudyError("Your answers were already submitted and can no longer be changed.");
}

/** Submit Parts I to III: validate, score with the stored model, and keep the results (Section 3.5, Phase 2 Step 2). */
export async function submit(db: SqlClient, accountId: string, ctx: StudyContext, now = new Date()): Promise<RespondentResult> {
  const state = await loadState(db, accountId);
  if (!state) throw new StudyError(NO_PROFILE, 400);
  if (state.row.status !== "in_progress") throw new StudyError("Your answers were already submitted.");
  const missing = missingForSubmit(state.answers);
  if (missing.length) throw new ValidationError(`Please complete: ${missing.join("; ")}.`);
  if (state.row.phase === "main") {
    const allowed = ctx.model.kind === "final" || (ctx.placeholder === true && ctx.model.kind === "placeholder");
    if (!allowed) {
      throw new StudyError("The study is not open yet: the posting-based weight model has not been installed. Please tell the researchers.", 503);
    }
    const used = await repo.mainPhaseChecksums(db);
    if (used.some((c) => c !== ctx.modelChecksum)) {
      throw new StudyError("The weight model changed after data collection started. Please tell the researchers.", 503);
    }
  }
  const result = scoreRespondent(state.answers.selfRatings as Ratings, state.answers.grades!.entries as CourseEntries, ctx.model);
  const changed = await repo.submitResponse(db, state.respondentId, {
    answersEnc: encryptJson(state.answers, answersContext(state.respondentId)),
    resultsEnc: encryptJson({ result, submittedPhase: state.row.phase } satisfies StoredResults, resultsContext(state.respondentId)),
    modelVersion: ctx.model.version,
    modelChecksum: ctx.modelChecksum,
    now,
  });
  if (changed !== 1) throw new StudyError("Your answers were already submitted.");
  return result;
}

export async function markViewed(db: SqlExecutor, accountId: string, now = new Date()) {
  const respondentId = await repo.findRespondentId(db, accountId);
  if (respondentId) await repo.markResultsViewed(db, respondentId, now);
}

/** Part IV, only after the results were viewed (Appendix D, Part IV directions). */
export async function saveUsability(db: SqlClient, accountId: string, input: unknown, now = new Date()) {
  const state = await loadState(db, accountId);
  if (!state || state.row.status === "in_progress") throw new StudyError("Submit Parts I to III first.", 400);
  if (!state.row.resultsViewedAt) throw new StudyError("View your results first, then answer Part IV.", 400);
  if (state.row.status === "completed") throw new StudyError("You already answered Part IV.");
  const answers: Answers = { ...state.answers, usability: checkUsability(input) };
  const changed = await repo.saveUsability(db, state.respondentId, encryptJson(answers, answersContext(state.respondentId)), now);
  if (changed !== 1) throw new StudyError("Part IV could not be saved.");
}

/** Withdraw from the study: delete the answers and results (Appendix D, Your rights). */
export async function withdraw(db: SqlClient, accountId: string, ctx: StudyContext) {
  if (!ctx.withdrawalOpen) {
    throw new StudyError("Data analysis has started, so answers can no longer be removed here. Contact the researchers.", 403);
  }
  const respondentId = await repo.findRespondentId(db, accountId);
  if (!respondentId) throw new StudyError("There are no answers to delete.", 404);
  await repo.deleteResponse(db, respondentId);
}

export async function revokeExpertReview(db: SqlExecutor, accountId: string, now = new Date()) {
  const respondentId = await repo.findRespondentId(db, accountId);
  if (respondentId) await repo.revokeExpertReview(db, respondentId, now);
}

/** Everything stored about the account, for "Download my data" (right of access). */
export async function exportMyData(db: SqlExecutor, accountId: string) {
  const account = await repo.findAccount(db, accountId);
  if (!account) throw new StudyError("Account not found.", 404);
  const state = await loadState(db, accountId);
  return {
    exportedAt: new Date().toISOString(),
    account: { name: account.fullName, email: account.email, createdAt: account.createdAt.toISOString(), lastLoginAt: account.lastLoginAt?.toISOString() ?? null },
    study: state
      ? {
          respondentId: state.respondentId,
          phase: state.row.phase,
          status: state.row.status,
          consent: {
            version: state.row.consentVersion,
            givenAt: state.row.consentedAt.toISOString(),
            eligibilityConfirmed: state.row.eligibilityConfirmed,
            participation: state.row.participationConsent,
            expertReview: state.row.expertReviewConsent,
          },
          answers: state.answers,
          results: state.results?.result ?? null,
          timestamps: {
            profile: state.row.profileSavedAt,
            grades: state.row.gradesSavedAt,
            selfRatings: state.row.selfRatingsSavedAt,
            submitted: state.row.submittedAt,
            resultsViewed: state.row.resultsViewedAt,
            usability: state.row.usabilitySavedAt,
          },
        }
      : null,
  };
}

/** Steps for the progress display. */
export function progressOf(state: RespondentState | null) {
  const a = state?.answers ?? {};
  return {
    started: Boolean(state),
    consent: Boolean(a.consent),
    profile: Boolean(a.profile),
    /** Part II: courses answered (of 17) and the confirmation box. */
    grades: Object.keys(a.grades?.entries ?? {}).length,
    gradesConfirmed: Boolean(a.grades?.confirmed),
    /** Part III: competencies rated (of 22). */
    selfRatings: Object.keys(a.selfRatings ?? {}).length,
    submitted: Boolean(state && state.row.status !== "in_progress"),
    resultsViewed: Boolean(state?.row.resultsViewedAt),
    completed: state?.row.status === "completed",
  };
}

export type { CompetencyCode, CourseEntry };
