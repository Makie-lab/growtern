/**
 * Every SQL statement of the app, written once for both databases (SQL Server and
 * PostgreSQL). All values are bound parameters. Column names that are not parameters
 * come only from fixed lists in this file.
 */
import type { Row, SqlExecutor } from "./client";

const uuid = (v: unknown) => String(v).toLowerCase();
const date = (v: unknown) => (v === null || v === undefined ? null : new Date(v as string | Date));
const bool = (v: unknown) => v === true || v === 1 || v === "1" || v === "t";

// ───────────────────────────── Accounts ─────────────────────────────

export interface AccountRow {
  accountId: string;
  email: string;
  fullName: string;
  passwordHash: string;
  failedLogins: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ACCOUNT_COLUMNS =
  "account_id, email, full_name, password_hash, failed_logins, locked_until, last_login_at, created_at, updated_at";

function toAccount(r: Row): AccountRow {
  return {
    accountId: uuid(r.account_id),
    email: String(r.email),
    fullName: String(r.full_name),
    passwordHash: String(r.password_hash),
    failedLogins: Number(r.failed_logins),
    lockedUntil: date(r.locked_until),
    lastLoginAt: date(r.last_login_at),
    createdAt: date(r.created_at)!,
    updatedAt: date(r.updated_at)!,
  };
}

export async function insertAccount(
  db: SqlExecutor,
  a: { accountId: string; email: string; fullName: string; passwordHash: string; now: Date },
) {
  await db.execute(
    `INSERT INTO growtern.accounts (account_id, email, full_name, password_hash, failed_logins, locked_until, last_login_at, created_at, updated_at)
     VALUES (@accountId, @email, @fullName, @passwordHash, 0, NULL, NULL, @now, @now)`,
    a,
  );
}

export async function findAccountByEmail(db: SqlExecutor, email: string): Promise<AccountRow | null> {
  const rows = await db.query(`SELECT ${ACCOUNT_COLUMNS} FROM growtern.accounts WHERE email = @email`, { email });
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function findAccount(db: SqlExecutor, accountId: string): Promise<AccountRow | null> {
  const rows = await db.query(`SELECT ${ACCOUNT_COLUMNS} FROM growtern.accounts WHERE account_id = @accountId`, { accountId });
  return rows[0] ? toAccount(rows[0]) : null;
}

export async function recordLoginSuccess(db: SqlExecutor, accountId: string, now: Date) {
  await db.execute(
    "UPDATE growtern.accounts SET failed_logins = 0, locked_until = NULL, last_login_at = @now WHERE account_id = @accountId",
    { accountId, now },
  );
}

export async function recordLoginFailure(db: SqlExecutor, accountId: string, failedLogins: number, lockedUntil: Date | null) {
  await db.execute(
    "UPDATE growtern.accounts SET failed_logins = @failedLogins, locked_until = @lockedUntil WHERE account_id = @accountId",
    { accountId, failedLogins, lockedUntil },
  );
}

export async function updateAccountName(db: SqlExecutor, accountId: string, fullName: string, now: Date) {
  return db.execute("UPDATE growtern.accounts SET full_name = @fullName, updated_at = @now WHERE account_id = @accountId", {
    accountId,
    fullName,
    now,
  });
}

export async function updateAccountPassword(db: SqlExecutor, accountId: string, passwordHash: string, now: Date) {
  return db.execute(
    "UPDATE growtern.accounts SET password_hash = @passwordHash, failed_logins = 0, locked_until = NULL, updated_at = @now WHERE account_id = @accountId",
    { accountId, passwordHash, now },
  );
}

/** Delete an account but keep its answers, now unlinked. Sessions, link and requests cascade. */
export async function deleteAccountOnly(db: SqlExecutor, accountId: string) {
  return db.execute("DELETE FROM growtern.accounts WHERE account_id = @accountId", { accountId });
}

/** Delete an account with its answers (call inside a transaction). Sessions, link and requests cascade. */
export async function deleteAccountAndAnswers(db: SqlExecutor, accountId: string) {
  const respondentId = await findRespondentId(db, accountId);
  if (respondentId) await db.execute("DELETE FROM growtern.responses WHERE respondent_id = @respondentId", { respondentId });
  return db.execute("DELETE FROM growtern.accounts WHERE account_id = @accountId", { accountId });
}

// ───────────────────────────── Sessions ─────────────────────────────

export interface SessionAccount {
  accountId: string;
  email: string;
  fullName: string;
  createdAt: Date;
  expiresAt: Date;
}

export async function insertSession(db: SqlExecutor, s: { tokenHash: string; accountId: string; now: Date; expiresAt: Date }) {
  await db.execute(
    "INSERT INTO growtern.sessions (token_hash, account_id, created_at, expires_at) VALUES (@tokenHash, @accountId, @now, @expiresAt)",
    s,
  );
}

export async function findSession(db: SqlExecutor, tokenHash: string, now: Date): Promise<SessionAccount | null> {
  const rows = await db.query(
    `SELECT s.account_id, s.expires_at, a.email, a.full_name, a.created_at
       FROM growtern.sessions s JOIN growtern.accounts a ON a.account_id = s.account_id
      WHERE s.token_hash = @tokenHash AND s.expires_at > @now`,
    { tokenHash, now },
  );
  const r = rows[0];
  if (!r) return null;
  return {
    accountId: uuid(r.account_id),
    email: String(r.email),
    fullName: String(r.full_name),
    createdAt: date(r.created_at)!,
    expiresAt: date(r.expires_at)!,
  };
}

export async function deleteSession(db: SqlExecutor, tokenHash: string) {
  await db.execute("DELETE FROM growtern.sessions WHERE token_hash = @tokenHash", { tokenHash });
}

export async function deleteSessionsForAccount(db: SqlExecutor, accountId: string) {
  await db.execute("DELETE FROM growtern.sessions WHERE account_id = @accountId", { accountId });
}

export async function deleteExpiredSessions(db: SqlExecutor, now: Date) {
  await db.execute("DELETE FROM growtern.sessions WHERE expires_at <= @now", { now });
}

// ───────────────────────────── Responses (Questionnaire A) ─────────────────────────────

export type ResponseStatus = "in_progress" | "submitted" | "completed";
export type StudyPhase = "pilot" | "main";

export interface ResponseRow {
  respondentId: string;
  phase: StudyPhase;
  status: ResponseStatus;
  consentVersion: string;
  consentedAt: Date;
  eligibilityConfirmed: boolean;
  participationConsent: boolean;
  expertReviewConsent: boolean;
  /** Part I (profile): column part1_saved_at. */
  profileSavedAt: Date | null;
  /** Part II (grades): column part4_saved_at. */
  gradesSavedAt: Date | null;
  /** Part III (self-ratings): column part3_saved_at. */
  selfRatingsSavedAt: Date | null;
  submittedAt: Date | null;
  resultsViewedAt: Date | null;
  usabilitySavedAt: Date | null;
  modelVersion: string | null;
  modelChecksum: string | null;
  answersEnc: string;
  resultsEnc: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// The part columns keep the numbering of the first Appendix D draft, so existing databases need no change:
// part1_saved_at = Part I (profile), part4_saved_at = Part II (grades), part3_saved_at = Part III (self-ratings).
// part2_saved_at belonged to the removed Challenges and Strategies part and is no longer written.
const RESPONSE_COLUMNS = `respondent_id, phase, status, consent_version, consented_at, eligibility_confirmed,
  participation_consent, expert_review_consent, part1_saved_at, part3_saved_at, part4_saved_at,
  submitted_at, results_viewed_at, usability_saved_at, model_version, model_checksum, answers_enc, results_enc,
  created_at, updated_at`;

function toResponse(r: Row): ResponseRow {
  return {
    respondentId: uuid(r.respondent_id),
    phase: r.phase as StudyPhase,
    status: r.status as ResponseStatus,
    consentVersion: String(r.consent_version),
    consentedAt: date(r.consented_at)!,
    eligibilityConfirmed: bool(r.eligibility_confirmed),
    participationConsent: bool(r.participation_consent),
    expertReviewConsent: bool(r.expert_review_consent),
    profileSavedAt: date(r.part1_saved_at),
    gradesSavedAt: date(r.part4_saved_at),
    selfRatingsSavedAt: date(r.part3_saved_at),
    submittedAt: date(r.submitted_at),
    resultsViewedAt: date(r.results_viewed_at),
    usabilitySavedAt: date(r.usability_saved_at),
    modelVersion: (r.model_version as string | null) ?? null,
    modelChecksum: r.model_checksum ? String(r.model_checksum).trim() : null,
    answersEnc: String(r.answers_enc),
    resultsEnc: (r.results_enc as string | null) ?? null,
    createdAt: date(r.created_at)!,
    updatedAt: date(r.updated_at)!,
  };
}

export async function findRespondentId(db: SqlExecutor, accountId: string): Promise<string | null> {
  const rows = await db.query("SELECT respondent_id FROM growtern.respondent_links WHERE account_id = @accountId", { accountId });
  return rows[0] ? uuid(rows[0].respondent_id) : null;
}

export async function findResponse(db: SqlExecutor, respondentId: string): Promise<ResponseRow | null> {
  const rows = await db.query(`SELECT ${RESPONSE_COLUMNS} FROM growtern.responses WHERE respondent_id = @respondentId`, {
    respondentId,
  });
  return rows[0] ? toResponse(rows[0]) : null;
}

/** Create the response row and its link to the account (call inside a transaction). */
export async function insertResponse(
  db: SqlExecutor,
  r: {
    respondentId: string;
    accountId: string;
    phase: StudyPhase;
    consentVersion: string;
    expertReviewConsent: boolean;
    answersEnc: string;
    now: Date;
  },
) {
  // The response starts with the consent and Part I (profile), given together.
  await db.execute(
    `INSERT INTO growtern.responses (respondent_id, phase, status, consent_version, consented_at, eligibility_confirmed,
       participation_consent, expert_review_consent, part1_saved_at, answers_enc, created_at, updated_at)
     VALUES (@respondentId, @phase, @status, @consentVersion, @now, @yes, @yes, @expertReviewConsent, @now, @answersEnc, @now, @now)`,
    {
      respondentId: r.respondentId,
      phase: r.phase,
      status: "in_progress",
      consentVersion: r.consentVersion,
      expertReviewConsent: r.expertReviewConsent,
      answersEnc: r.answersEnc,
      now: r.now,
      yes: true,
    },
  );
  await db.execute(
    "INSERT INTO growtern.respondent_links (account_id, respondent_id, created_at) VALUES (@accountId, @respondentId, @now)",
    { accountId: r.accountId, respondentId: r.respondentId, now: r.now },
  );
}

export async function updateConsent(
  db: SqlExecutor,
  respondentId: string,
  c: { consentVersion: string; expertReviewConsent: boolean; now: Date },
) {
  return db.execute(
    `UPDATE growtern.responses SET consent_version = @consentVersion, consented_at = @now, expert_review_consent = @expertReviewConsent,
       updated_at = @now WHERE respondent_id = @respondentId AND status = @status`,
    { respondentId, ...c, status: "in_progress" },
  );
}

/** Withdraw only the optional expert-review consent (allowed at any time). */
export async function revokeExpertReview(db: SqlExecutor, respondentId: string, now: Date) {
  return db.execute(
    "UPDATE growtern.responses SET expert_review_consent = @no, updated_at = @now WHERE respondent_id = @respondentId",
    { respondentId, now, no: false },
  );
}

/** Replace the encrypted answers without touching the part timestamps (while in progress). */
export async function saveAnswers(db: SqlExecutor, respondentId: string, answersEnc: string, now: Date) {
  return db.execute(
    `UPDATE growtern.responses SET answers_enc = @answersEnc, updated_at = @now
      WHERE respondent_id = @respondentId AND status = @status`,
    { respondentId, answersEnc, now, status: "in_progress" },
  );
}

const PART_COLUMNS = { profile: "part1_saved_at", grades: "part4_saved_at", selfRatings: "part3_saved_at" } as const;
export type DraftPart = keyof typeof PART_COLUMNS;

/** Save a draft step; only while the response is still in progress. Returns the rows changed (0 or 1). */
export async function saveDraft(db: SqlExecutor, respondentId: string, part: DraftPart, answersEnc: string, now: Date) {
  const column = PART_COLUMNS[part];
  return db.execute(
    `UPDATE growtern.responses SET answers_enc = @answersEnc, ${column} = @now, updated_at = @now
      WHERE respondent_id = @respondentId AND status = @status`,
    { respondentId, answersEnc, now, status: "in_progress" },
  );
}

export async function submitResponse(
  db: SqlExecutor,
  respondentId: string,
  s: { answersEnc: string; resultsEnc: string; modelVersion: string; modelChecksum: string; now: Date },
) {
  return db.execute(
    `UPDATE growtern.responses SET status = @submitted, answers_enc = @answersEnc, results_enc = @resultsEnc,
       model_version = @modelVersion, model_checksum = @modelChecksum, submitted_at = @now, updated_at = @now
      WHERE respondent_id = @respondentId AND status = @inProgress`,
    { respondentId, ...s, submitted: "submitted", inProgress: "in_progress" },
  );
}

export async function markResultsViewed(db: SqlExecutor, respondentId: string, now: Date) {
  return db.execute(
    `UPDATE growtern.responses SET results_viewed_at = @now, updated_at = @now
      WHERE respondent_id = @respondentId AND results_viewed_at IS NULL AND status <> @inProgress`,
    { respondentId, now, inProgress: "in_progress" },
  );
}

export async function saveUsability(db: SqlExecutor, respondentId: string, answersEnc: string, now: Date) {
  return db.execute(
    `UPDATE growtern.responses SET answers_enc = @answersEnc, usability_saved_at = @now, status = @completed, updated_at = @now
      WHERE respondent_id = @respondentId AND status = @submitted AND results_viewed_at IS NOT NULL`,
    { respondentId, answersEnc, now, completed: "completed", submitted: "submitted" },
  );
}

/** Withdrawal: delete the answers; the link row goes with them (ON DELETE CASCADE). */
export async function deleteResponse(db: SqlExecutor, respondentId: string) {
  return db.execute("DELETE FROM growtern.responses WHERE respondent_id = @respondentId", { respondentId });
}

// ───────────────────────────── Researcher tools ─────────────────────────────

export async function listResponses(db: SqlExecutor): Promise<ResponseRow[]> {
  const rows = await db.query(`SELECT ${RESPONSE_COLUMNS} FROM growtern.responses ORDER BY created_at`);
  return rows.map(toResponse);
}

export interface LinkRow {
  respondentId: string;
  accountId: string;
  email: string;
  fullName: string;
}

export async function listLinks(db: SqlExecutor): Promise<LinkRow[]> {
  const rows = await db.query(
    `SELECT l.respondent_id, l.account_id, a.email, a.full_name
       FROM growtern.respondent_links l JOIN growtern.accounts a ON a.account_id = l.account_id`,
  );
  return rows.map((r) => ({ respondentId: uuid(r.respondent_id), accountId: uuid(r.account_id), email: String(r.email), fullName: String(r.full_name) }));
}

export async function mainPhaseChecksums(db: SqlExecutor): Promise<string[]> {
  const rows = await db.query(
    "SELECT DISTINCT model_checksum FROM growtern.responses WHERE phase = @main AND model_checksum IS NOT NULL",
    { main: "main" },
  );
  return rows.map((r) => String(r.model_checksum).trim());
}

export async function deletePilotResponses(db: SqlExecutor) {
  return db.execute("DELETE FROM growtern.responses WHERE phase = @pilot", { pilot: "pilot" });
}

/** End of the study: delete all answers and all accounts (sessions, links and requests cascade). */
export async function purgeEverything(db: SqlExecutor) {
  const responses = await db.execute("DELETE FROM growtern.responses");
  const accounts = await db.execute("DELETE FROM growtern.accounts");
  return { responses, accounts };
}

export async function countRows(db: SqlExecutor) {
  const one = async (table: string) => {
    const rows = await db.query(`SELECT CAST(COUNT(*) AS INT) AS n FROM growtern.${table}`);
    return Number(rows[0]?.n ?? 0);
  };
  return {
    accounts: await one("accounts"),
    sessions: await one("sessions"),
    responses: await one("responses"),
    respondentLinks: await one("respondent_links"),
    expertRequests: await one("expert_requests"),
  };
}

// ───────────────────────────── Expert requests (outside the study) ─────────────────────────────

export interface ExpertRequestRow {
  requestId: string;
  expertId: string;
  preferredMode: string;
  status: string;
  createdAt: Date;
}

export async function insertExpertRequest(
  db: SqlExecutor,
  r: { requestId: string; accountId: string; expertId: string; preferredMode: string; message: string; now: Date },
) {
  await db.execute(
    `INSERT INTO growtern.expert_requests (request_id, account_id, expert_id, preferred_mode, message, status, created_at)
     VALUES (@requestId, @accountId, @expertId, @preferredMode, @message, @status, @now)`,
    { ...r, status: "pending" },
  );
}

export async function listExpertRequests(db: SqlExecutor, accountId: string): Promise<ExpertRequestRow[]> {
  const rows = await db.query(
    `SELECT request_id, expert_id, preferred_mode, status, created_at FROM growtern.expert_requests
      WHERE account_id = @accountId ORDER BY created_at DESC`,
    { accountId },
  );
  return rows.map((r) => ({
    requestId: uuid(r.request_id),
    expertId: String(r.expert_id),
    preferredMode: String(r.preferred_mode),
    status: String(r.status),
    createdAt: date(r.created_at)!,
  }));
}
