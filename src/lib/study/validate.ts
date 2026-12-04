/**
 * Input checks for each part of Questionnaire A (Appendix D). Drafts may be incomplete;
 * `missingForSubmit` decides whether the answers can be submitted (incomplete responses are
 * not counted; Chapter 1, Scope).
 *
 * Parts: consent and Part I (profile) when the account is created; Part II (grades);
 * Part III (self-ratings); Part IV (usability) after the results.
 */
import { COURSE_NUMBERS, isCourseEntry, type CourseEntry } from "@/data/study/courses";
import { COMPETENCY_CODES, isCompetencyCode, type CompetencyCode } from "@/data/study/pathways";
import { CURRENT_JOB_OPTIONS, PART_SHORT, type CurrentJobPathway, type RespondentStatus } from "@/data/study/survey";

export type AnswerPart = "consent" | "profile" | "grades" | "selfRatings" | "usability";

export class ValidationError extends Error {
  constructor(
    message: string,
    /** The part the message is about, so a form can show it next to that part. */
    readonly part?: AnswerPart,
  ) {
    super(message);
    this.name = "ValidationError";
  }
}

export interface ConsentAnswers {
  eligibility: boolean;
  participation: boolean;
  expertReview: boolean;
  version: string;
  at: string;
}
/** Part I. Demographic Profile. */
export interface ProfileAnswers {
  status: RespondentStatus;
  gradMonth: number;
  gradYear: number;
  currentJob: CurrentJobPathway | null;
}
/** Part II. Academic Grade Intake. */
export interface GradeAnswers {
  entries: Partial<Record<number, CourseEntry>>;
  confirmed: boolean;
}
/** Part III. Competency Self-Assessment. */
export type SelfRatings = Partial<Record<CompetencyCode, number>>;
/** Part IV. System Usability Scale and item 11. */
export interface UsabilityAnswers {
  sus: number[];
  item11: number;
}

export interface Answers {
  consent?: ConsentAnswers;
  profile?: ProfileAnswers;
  grades?: GradeAnswers;
  selfRatings?: SelfRatings;
  usability?: UsabilityAnswers;
}

/**
 * Answers as stored. Records saved before the renumbering of November 2026 used part1
 * (profile), part3 (self-ratings), part4 (grades) and part5 (usability); their part2 held the
 * removed Challenges and Strategies and is left out.
 */
export function normalizeAnswers(stored: unknown): Answers {
  const r = (stored && typeof stored === "object" ? stored : {}) as Record<string, unknown>;
  const pick = <K extends keyof Answers>(key: K, legacy: string): Answers[K] | undefined => (r[key] ?? r[legacy]) as Answers[K] | undefined;
  const out: Answers = {};
  if (r.consent) out.consent = r.consent as ConsentAnswers;
  const profile = pick("profile", "part1");
  const grades = pick("grades", "part4");
  const selfRatings = pick("selfRatings", "part3");
  const usability = pick("usability", "part5");
  if (profile) out.profile = profile;
  if (grades) out.grades = grades;
  if (selfRatings) out.selfRatings = selfRatings;
  if (usability) out.usability = usability;
  return out;
}

const obj = (v: unknown, part?: AnswerPart): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ValidationError("Invalid form data.", part);
  return v as Record<string, unknown>;
};

/** Month index (year·12 + month − 1) of "now" in Philippine time. */
function manilaMonthIndex(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")!.value);
  const m = Number(parts.find((p) => p.type === "month")!.value);
  return y * 12 + (m - 1);
}

export function checkConsent(input: unknown): { eligibility: boolean; participation: boolean; expertReview: boolean } {
  const o = obj(input, "consent");
  if (o.eligibility !== true || o.participation !== true) {
    throw new ValidationError("Tick the two required boxes to take part. You can stop at any time without penalty.", "consent");
  }
  return { eligibility: true, participation: true, expertReview: o.expertReview === true };
}

/** Part I. Demographic Profile. */
export function checkProfile(input: unknown, now = new Date()): ProfileAnswers {
  const o = obj(input, "profile");
  const fail = (message: string): never => {
    throw new ValidationError(message, "profile");
  };
  const status = o.status;
  if (status !== "graduating" && status !== "fresh_graduate") fail("Choose your respondent status.");
  const gradMonth = Number(o.gradMonth);
  const gradYear = Number(o.gradYear);
  if (!Number.isInteger(gradMonth) || gradMonth < 1 || gradMonth > 12) fail("Choose your graduation month.");
  if (!Number.isInteger(gradYear) || gradYear < 2000 || gradYear > 2100) fail("Enter your graduation year.");
  const diff = gradYear * 12 + (gradMonth - 1) - manilaMonthIndex(now);
  if (status === "fresh_graduate" && (diff > 0 || diff < -12)) {
    fail("BSIT Fresh Graduates graduated within the last 12 months. Check the graduation month and year.");
  }
  if (status === "graduating" && (diff < 0 || diff > 24)) {
    fail("Enter your expected graduation month and year (this academic year).");
  }
  let currentJob: CurrentJobPathway | null = null;
  if (status === "fresh_graduate" && o.currentJob !== null && o.currentJob !== undefined && o.currentJob !== "") {
    if (!CURRENT_JOB_OPTIONS.some((x) => x.value === o.currentJob)) fail("Choose one of the listed pathways.");
    currentJob = o.currentJob as CurrentJobPathway;
  }
  return { status: status as RespondentStatus, gradMonth, gradYear, currentJob };
}

/** Part II. Academic Grade Intake (a draft may leave courses blank). */
export function checkGrades(input: unknown): GradeAnswers {
  const o = obj(input, "grades");
  const entries: Partial<Record<number, CourseEntry>> = {};
  const raw = o.entries === undefined ? {} : obj(o.entries, "grades");
  for (const [key, value] of Object.entries(raw)) {
    const no = Number(key);
    if (!COURSE_NUMBERS.includes(no)) throw new ValidationError("Unknown course.", "grades");
    if (value === null || value === undefined || value === "") continue;
    if (!isCourseEntry(value)) throw new ValidationError(`Choose a grade or one of the two boxes for course ${no}.`, "grades");
    entries[no] = value;
  }
  return { entries, confirmed: o.confirmed === true };
}

/** Part III. Competency Self-Assessment (a draft may leave competencies unrated). */
export function checkSelfRatings(input: unknown): SelfRatings {
  const o = obj(input, "selfRatings");
  const out: SelfRatings = {};
  for (const [code, value] of Object.entries(o)) {
    if (!isCompetencyCode(code)) throw new ValidationError("Unknown competency.", "selfRatings");
    if (value === null || value === undefined || value === "") continue;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw new ValidationError(`Choose a level from 1 to 5 for ${code}.`, "selfRatings");
    out[code] = n;
  }
  return out;
}

/** Part IV. System Usability Scale (items 1 to 10) and item 11. */
export function checkUsability(input: unknown): UsabilityAnswers {
  const o = obj(input, "usability");
  const sus = Array.isArray(o.sus) ? o.sus.map(Number) : [];
  if (sus.length !== 10 || sus.some((n) => !Number.isInteger(n) || n < 1 || n > 5)) {
    throw new ValidationError("Answer all 10 usability statements.", "usability");
  }
  const item11 = Number(o.item11);
  if (!Number.isInteger(item11) || item11 < 1 || item11 > 5) throw new ValidationError("Answer item 11.", "usability");
  return { sus, item11 };
}

/** What is still missing before the answers can be submitted (consent, Parts I to III). */
export function missingForSubmit(a: Answers): string[] {
  const missing: string[] = [];
  if (!a.consent) missing.push("consent");
  if (!a.profile) missing.push(PART_SHORT.profile);
  const entries = a.grades?.entries ?? {};
  const blank = COURSE_NUMBERS.filter((n) => entries[n] === undefined);
  if (blank.length) missing.push(`${PART_SHORT.grades} (${blank.length} course${blank.length === 1 ? "" : "s"} without an answer)`);
  if (!a.grades?.confirmed) missing.push(`${PART_SHORT.grades} confirmation box`);
  const ratings = a.selfRatings ?? {};
  const unrated = COMPETENCY_CODES.filter((c) => ratings[c] === undefined);
  if (unrated.length) missing.push(`${PART_SHORT.selfAssessment} (${unrated.length} competenc${unrated.length === 1 ? "y" : "ies"} not rated)`);
  return missing;
}
