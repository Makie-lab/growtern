/**
 * Questionnaire A workflow (Chapter 3, Section 3.5, Phase 2), without Next.js dependencies.
 *
 * consent → Part I → Part II → Part III → Part IV → submit (results computed and stored)
 * → results viewed → Part V (SUS and item 11). One response per account; Parts I to IV
 * can be edited until they are submitted. Answers and results are encrypted with the
 * respondent's UUID as associated data, so a value cannot be moved to another row.
 */
import { randomUUID } from "node:crypto";
import type { SqlClient, SqlExecutor } from "@/lib/db/client";
import * as repo from "@/lib/db/repo";
import { decryptJson, encryptJson } from "@/lib/security/crypto";
import { CONSENT_VERSION, PILOT_CONSENT_VERSION } from "@/data/study/consent";
import type { CourseEntry } from "@/data/study/courses";
import type { CompetencyCode } from "@/data/study/pathways";
import type { StudyModel } from "@/data/study/model";
import { scoreRespondent, type CourseEntries, type Ratings, type RespondentResult } from "./scoring";
import {
  checkConsent,
  checkPart1,
  checkPart2,
  checkPart3,
  checkPart4,
  checkPart5,
  missingForSubmit,
  ValidationError,
  type Answers,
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

/** Decrypt one stored response (researcher tools: export and profile cards). */
export function decryptResponse(row: repo.ResponseRow): { answers: Answers; results: StoredResults | null } {
  return {
    answers: decryptJson<Answers>(row.answersEnc, answersContext(row.respondentId)),
    results: row.resultsEnc ? decryptJson<StoredResults>(row.resultsEnc, resultsContext(row.respondentId)) : null,
  };
}

export async function loadState(db: SqlExecutor, accountId: string): Promise<RespondentState | null> {
  const respondentId = await repo.findRespondentId(db, accountId);
  if (!respondentId) return null;
  const row = await repo.findResponse(db, respondentId);
  if (!row) return null;
  return {
    respondentId,
    row,
    answers: decryptJson<Answers>(row.answersEnc, answersContext(respondentId)),
    results: row.resultsEnc ? decryptJson<StoredResults>(row.resultsEnc, resultsContext(respondentId)) : null,
  };
}

/** Step 0: consent. Creates the response the first time; can be changed until submission. */
export async function saveConsent(db: SqlClient, accountId: string, input: unknown, ctx: StudyContext, now = new Date()) {
  const consent = checkConsent(input);
  const version = ctx.phase === "pilot" ? PILOT_CONSENT_VERSION : CONSENT_VERSION;
  const record = { ...consent, version, at: now.toISOString() };
  const state = await loadState(db, accountId);
  if (!state) {
    const respondentId = randomUUID();
    const answers: Answers = { consent: record };
    await db.transaction((tx) =>
      repo.insertResponse(tx, {
        respondentId,
        accountId,
        phase: ctx.phase,
        consentVersion: version,
        expertReviewConsent: consent.expertReview,
        answersEnc: encryptJson(answers, answersContext(respondentId)),
        now,
      }),
    );
    return;
  }
  if (state.row.status !== "in_progress") throw new StudyError("Your answers were already submitted.");
  const answers: Answers = { ...state.answers, consent: record };
  await db.transaction(async (tx) => {
    await repo.updateConsent(tx, state.respondentId, { consentVersion: version, expertReviewConsent: consent.expertReview, now });
    await repo.saveAnswers(tx, state.respondentId, encryptJson(answers, answersContext(state.respondentId)), now);
  });
}

type Part = "part1" | "part2" | "part3" | "part4";

/** Save one part as a draft (Parts I to IV). */
export async function savePart(db: SqlClient, accountId: string, part: Part, input: unknown, now = new Date()) {
  const state = await loadState(db, accountId);
  if (!state) throw new StudyError("Give your consent first.", 400);
  if (state.row.status !== "in_progress") throw new StudyError("Your answers were already submitted and can no longer be changed.");
  const answers: Answers = { ...state.answers };
  if (part === "part1") answers.part1 = checkPart1(input, now);
  if (part === "part2") answers.part2 = checkPart2(input);
  if (part === "part3") answers.part3 = { ...answers.part3, ...checkPart3(input) };
  if (part === "part4") {
    const p4 = checkPart4(input);
    answers.part4 = { entries: { ...answers.part4?.entries, ...p4.entries }, confirmed: p4.confirmed };
  }
  const changed = await repo.saveDraft(db, state.respondentId, part, encryptJson(answers, answersContext(state.respondentId)), now);
  if (changed !== 1) throw new StudyError("Your answers were already submitted and can no longer be changed.");
}

/** Submit Parts I to IV: validate, score with the stored model, and keep the results (Section 3.5, Phase 2 Step 2). */
export async function submit(db: SqlClient, accountId: string, ctx: StudyContext, now = new Date()): Promise<RespondentResult> {
  const state = await loadState(db, accountId);
  if (!state) throw new StudyError("Give your consent first.", 400);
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
  const ratings = state.answers.part3 as Ratings;
  const entries = state.answers.part4!.entries as CourseEntries;
  const result = scoreRespondent(ratings, entries, ctx.model);
  const answers: Answers = { ...state.answers, part2: state.answers.part2 ?? checkPart2({}) };
  const changed = await repo.submitResponse(db, state.respondentId, {
    answersEnc: encryptJson(answers, answersContext(state.respondentId)),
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

/** Part V, only after the results were viewed (Appendix D, Part V directions). */
export async function saveUsability(db: SqlClient, accountId: string, input: unknown, now = new Date()) {
  const state = await loadState(db, accountId);
  if (!state || state.row.status === "in_progress") throw new StudyError("Submit Parts I to IV first.", 400);
  if (!state.row.resultsViewedAt) throw new StudyError("View your results first, then answer Part V.", 400);
  if (state.row.status === "completed") throw new StudyError("You already answered Part V.");
  const answers: Answers = { ...state.answers, part5: checkPart5(input) };
  const changed = await repo.saveUsability(db, state.respondentId, encryptJson(answers, answersContext(state.respondentId)), now);
  if (changed !== 1) throw new StudyError("Part V could not be saved.");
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
            part1: state.row.part1SavedAt, part2: state.row.part2SavedAt, part3: state.row.part3SavedAt, part4: state.row.part4SavedAt,
            submitted: state.row.submittedAt, resultsViewed: state.row.resultsViewedAt, partV: state.row.usabilitySavedAt,
          },
        }
      : null,
  };
}

/** Steps for the progress display. */
export function progressOf(state: RespondentState | null) {
  const a = state?.answers ?? {};
  const ratings = Object.keys(a.part3 ?? {}).length;
  const courses = Object.keys(a.part4?.entries ?? {}).length;
  return {
    started: Boolean(state),
    consent: Boolean(a.consent),
    part1: Boolean(a.part1),
    part2: Boolean(state && (state.row.part2SavedAt || state.row.status !== "in_progress")),
    part3: ratings,
    part4: courses,
    submitted: Boolean(state && state.row.status !== "in_progress"),
    resultsViewed: Boolean(state?.row.resultsViewedAt),
    completed: state?.row.status === "completed",
  };
}

export type { CompetencyCode, CourseEntry };
