/**
 * Input checks for each part of Questionnaire A (Appendix D). Drafts may be incomplete;
 * `checkComplete` decides whether Parts I to IV can be submitted (incomplete responses are
 * not counted; Chapter 1, Scope).
 */
import { COURSE_NUMBERS, isCourseEntry, type CourseEntry } from "@/data/study/courses";
import { COMPETENCY_CODES, isCompetencyCode, type CompetencyCode } from "@/data/study/pathways";
import {
  CHALLENGES,
  CURRENT_JOB_OPTIONS,
  STRATEGIES,
  type ChallengeCode,
  type CurrentJobPathway,
  type RespondentStatus,
  type StrategyCode,
} from "@/data/study/survey";

export class ValidationError extends Error {
  constructor(message: string) {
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
export interface Part1Answers {
  status: RespondentStatus;
  gradMonth: number;
  gradYear: number;
  currentJob: CurrentJobPathway | null;
}
export interface Part2Answers {
  challenges: ChallengeCode[];
  challengesOther: string;
  strategies: StrategyCode[];
  strategiesOther: string;
}
export type Part3Answers = Partial<Record<CompetencyCode, number>>;
export interface Part4Answers {
  entries: Partial<Record<number, CourseEntry>>;
  confirmed: boolean;
}
export interface Part5Answers {
  sus: number[];
  item11: number;
}

export interface Answers {
  consent?: ConsentAnswers;
  part1?: Part1Answers;
  part2?: Part2Answers;
  part3?: Part3Answers;
  part4?: Part4Answers;
  part5?: Part5Answers;
}

const obj = (v: unknown): Record<string, unknown> => {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ValidationError("Invalid form data.");
  return v as Record<string, unknown>;
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Month index (year·12 + month − 1) of "now" in Philippine time. */
function manilaMonthIndex(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit" }).formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")!.value);
  const m = Number(parts.find((p) => p.type === "month")!.value);
  return y * 12 + (m - 1);
}

export function checkConsent(input: unknown): { eligibility: boolean; participation: boolean; expertReview: boolean } {
  const o = obj(input);
  if (o.eligibility !== true || o.participation !== true) {
    throw new ValidationError("Tick the two required boxes to take part. You can stop at any time without penalty.");
  }
  return { eligibility: true, participation: true, expertReview: o.expertReview === true };
}

export function checkPart1(input: unknown, now = new Date()): Part1Answers {
  const o = obj(input);
  const status = o.status;
  if (status !== "graduating" && status !== "fresh_graduate") throw new ValidationError("Choose your respondent status.");
  const gradMonth = Number(o.gradMonth);
  const gradYear = Number(o.gradYear);
  if (!Number.isInteger(gradMonth) || gradMonth < 1 || gradMonth > 12) throw new ValidationError("Choose your graduation month.");
  if (!Number.isInteger(gradYear) || gradYear < 2000 || gradYear > 2100) throw new ValidationError("Enter your graduation year.");
  const diff = gradYear * 12 + (gradMonth - 1) - manilaMonthIndex(now);
  if (status === "fresh_graduate" && (diff > 0 || diff < -12)) {
    throw new ValidationError("BSIT Fresh Graduates graduated within the last 12 months. Check the graduation month and year.");
  }
  if (status === "graduating" && (diff < 0 || diff > 24)) {
    throw new ValidationError("Enter your expected graduation month and year (this academic year).");
  }
  let currentJob: CurrentJobPathway | null = null;
  if (status === "fresh_graduate" && o.currentJob !== null && o.currentJob !== undefined && o.currentJob !== "") {
    if (!CURRENT_JOB_OPTIONS.some((x) => x.value === o.currentJob)) throw new ValidationError("Choose one of the listed pathways.");
    currentJob = o.currentJob as CurrentJobPathway;
  }
  return { status, gradMonth, gradYear, currentJob };
}

export function checkPart2(input: unknown): Part2Answers {
  const o = obj(input);
  const pick = <T extends string>(v: unknown, allowed: readonly T[]): T[] =>
    Array.isArray(v) ? allowed.filter((code) => v.includes(code)) : [];
  return {
    challenges: pick(o.challenges, CHALLENGES.map((c) => c.code)),
    challengesOther: text(o.challengesOther, 300),
    strategies: pick(o.strategies, STRATEGIES.map((s) => s.code)),
    strategiesOther: text(o.strategiesOther, 300),
  };
}

export function checkPart3(input: unknown): Part3Answers {
  const o = obj(input);
  const out: Part3Answers = {};
  for (const [code, value] of Object.entries(o)) {
    if (!isCompetencyCode(code)) throw new ValidationError("Unknown competency.");
    if (value === null || value === undefined || value === "") continue;
    const n = Number(value);
    if (!Number.isInteger(n) || n < 1 || n > 5) throw new ValidationError(`Choose a level from 1 to 5 for ${code}.`);
    out[code] = n;
  }
  return out;
}

export function checkPart4(input: unknown): Part4Answers {
  const o = obj(input);
  const entries: Partial<Record<number, CourseEntry>> = {};
  const raw = o.entries === undefined ? {} : obj(o.entries);
  for (const [key, value] of Object.entries(raw)) {
    const no = Number(key);
    if (!COURSE_NUMBERS.includes(no)) throw new ValidationError("Unknown course.");
    if (value === null || value === undefined || value === "") continue;
    if (!isCourseEntry(value)) throw new ValidationError(`Choose a grade or one of the two boxes for course ${no}.`);
    entries[no] = value;
  }
  return { entries, confirmed: o.confirmed === true };
}

export function checkPart5(input: unknown): Part5Answers {
  const o = obj(input);
  const sus = Array.isArray(o.sus) ? o.sus.map(Number) : [];
  if (sus.length !== 10 || sus.some((n) => !Number.isInteger(n) || n < 1 || n > 5)) {
    throw new ValidationError("Answer all 10 usability statements.");
  }
  const item11 = Number(o.item11);
  if (!Number.isInteger(item11) || item11 < 1 || item11 > 5) throw new ValidationError("Answer item 11.");
  return { sus, item11 };
}

/** What is still missing before Parts I to IV can be submitted. */
export function missingForSubmit(a: Answers): string[] {
  const missing: string[] = [];
  if (!a.consent) missing.push("consent");
  if (!a.part1) missing.push("Part I");
  const ratings = a.part3 ?? {};
  const unrated = COMPETENCY_CODES.filter((c) => ratings[c] === undefined);
  if (unrated.length) missing.push(`Part III (${unrated.length} competenc${unrated.length === 1 ? "y" : "ies"} not rated)`);
  const entries = a.part4?.entries ?? {};
  const blank = COURSE_NUMBERS.filter((n) => entries[n] === undefined);
  if (blank.length) missing.push(`Part IV (${blank.length} course${blank.length === 1 ? "" : "s"} without an answer)`);
  if (!a.part4?.confirmed) missing.push("Part IV confirmation box");
  return missing;
}
