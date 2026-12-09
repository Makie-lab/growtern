/**
 * Screening of candidate job postings against the inclusion rules of Chapter 3,
 * Section 3.5 (Phase 1, Step 1) and the title keywords of Table 3.5.
 *
 * This only applies the rules that can be checked from a candidate list (title, stated
 * experience, posted date, employer, location). It never decides alone: every row it cannot
 * settle is marked "check" with the reason, and the researchers confirm each posting on its
 * saved page before it is coded (rule 6). No result here enters the model.
 */
import type { PathwayId } from "@/data/study/pathways";

export type ScreenStatus = "keep" | "check" | "repeat" | "drop";

export interface CandidateRow {
  id: string;
  pathway: PathwayId;
  title: string;
  employer: string;
  location: string;
  postedDate: string;
  experience: string;
  notes: string;
  savedFile: string;
  verified: string;
}

/**
 * The research team's readings of the rules. Each one is a decision the paper leaves open;
 * the defaults are the suggested readings and are printed with every run.
 */
export interface ScreenOptions {
  /** Today (YYYY-MM-DD). Postings older than `maxAgeMonths` before this date may have closed. */
  asOf: string;
  maxAgeMonths: number;
  /** Rule 2 reading: a posting qualifies when the minimum experience it asks for is at most this. */
  maxMinimumYears: number;
  /** Rule 2(c): do numbered entry levels in the title ("I", "1", "L1", "Level I") count as entry-level words? */
  numberedLevelsAreEntry: boolean;
  /** Postings "for pooling" collect applicants for future openings: exclude them? */
  dropPooling: boolean;
}

export const DEFAULT_SCREEN_OPTIONS: Omit<ScreenOptions, "asOf"> = {
  maxAgeMonths: 3,
  maxMinimumYears: 2,
  numberedLevelsAreEntry: false,
  dropPooling: true,
};

export interface ScreenResult {
  id: string;
  pathway: PathwayId;
  status: ScreenStatus;
  repeatOf: string | null;
  minimumYears: number | null;
  needsSaving: boolean;
  reasons: string[];
}

// ── Rule 3: excluded title words ──
const EXCLUDED_TITLE = /\b(senior|sr\.?|lead|principal|manager|head|supervisor|architect)\b/i;

// ── Rule 2(c): entry-level title words (Section 3.5 lists Junior, Associate, Trainee, Graduate) ──
const ENTRY_TITLE = /\b(junior|jr\.?|associate|trainee|graduate|grad|entry[- ]level|fresh)\b/i;
const NUMBERED_LEVEL = /(\b(level|lvl)\s*(i|1)\b|\bl1\b|\b(i|1)\s*$|\b(i|1)\b(?=\s*[-–(,|]))/i;
const ACCEPTS_FRESH = /\b(fresh\s*grad\w*|recent\s*grad\w*|new\s*grad\w*|no\s+(prior\s+)?experience|graduating\s+students?|0\s*[-–]\s*\d+\s*(years?|yrs?))\b/i;

// ── Table 3.5: title keywords per pathway ──
const KEYWORDS: Record<PathwayId, RegExp> = {
  SD: /\b(software\s+(developer|engineer(ing)?)|web\s+developer|programmer|front[- ]?end|back[- ]?end|full[- ]?stack|mobile|android|ios|flutter|application\s+developer|developer)\b/i,
  TS: /\b(it\s+support|technical\s+support|tech\s+support|help\s*desk|service\s+desk|desktop\s+support|it\s+technician|computer\s+technician|end[- ]user\s+support|it\s+helpdesk)\b/i,
  SA: /\b(systems?\s+analyst|business\s+systems\s+analyst|it\s+business\s+analyst|business\s+analyst|it\s+analyst|requirements\s+analyst|functional\s+analyst|application\s+analyst|erp\s+analyst)\b/i,
  DA: /\b(data\s+analyst|bi\s+(analyst|developer)|business\s+intelligence|reporting\s+analyst|database\s+(administrator|developer)|dba|sql\s+developer|data\s+engineer)\b/i,
};
/** Narrower keywords: the generic "developer" alone and data engineer titles without "junior". */
const BARE_DEVELOPER = /^\W*(jr\.?|junior)?\s*developer\b/i;

const SA_IT_CONTEXT = /\b(it|systems?|software|erp|sap|application|technology|digital|salesforce)\b/i;

const monthsBefore = (iso: string, months: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
};

/** The first YYYY-MM-DD in a cell such as "index date 2026-10-27" or "2026-11-20". */
export function parseDate(cell: string): string | null {
  const m = /(\d{4}-\d{2}-\d{2})/.exec(cell);
  return m ? m[1] : null;
}

/**
 * The minimum years of experience a posting asks for, read from its experience text:
 * "at least 2", "minimum of 1", "2+ years", "1-2 years", "1 to 4 years", "6 months".
 * Fresh-graduate wording gives 0. Returns null when no amount is stated.
 */
export function minimumYears(text: string): number | null {
  const found: number[] = [];
  let t = text.toLowerCase().replace(/[–—]/g, "-");
  // "up to 3 years" sets a ceiling, not a minimum.
  t = t.replace(/\bup\s+to\s+\d+(?:\.\d+)?[\s-]*(?:years?|yrs?)/g, () => {
    found.push(0);
    return " ";
  });
  const num = String.raw`(\d+(?:\.\d+)?)`;
  const unit = String.raw`[\s-]*(?:\+\s*)?(?:years?|yrs?|year\(s\)|year’s|year's)`;
  for (const m of t.matchAll(new RegExp(`${num}\\s*(?:-|to)\\s*${num}${unit}`, "g"))) found.push(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`(?:at\\s+least|minimum(?:\\s+of)?|min\\.?(?:\\s+of)?)\\s*${num}${unit}`, "g"))) found.push(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`${num}\\s*\\+${unit.replace(String.raw`(?:\+\s*)?`, "")}`, "g"))) found.push(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`${num}${unit}`, "g"))) found.push(Number(m[1]));
  for (const m of t.matchAll(new RegExp(`${num}\\s*months?`, "g"))) found.push(Number(m[1]) / 12);
  if (ACCEPTS_FRESH.test(t)) found.push(0);
  return found.length ? Math.min(...found) : null;
}

/** Employer name without legal suffixes, inferred notes and punctuation, for the repeat check. */
export function normalizeEmployer(name: string): string {
  const n = name
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/\b(inc|corp|corporation|incorporated|co|ltd|limited|philippines|ph|group|the|in)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  return /^(not shown|unknown|verified)\b/.test(n) || n === "" ? "" : n;
}

/** Job title without location, shift, salary and "open for fresh graduates" add-ons. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/\(.*?\)|\[.*?\]/g, " ")
    .replace(/\|.*$/, " ")
    .replace(/\b(open\s+(for|to)\s+fresh\s+grad\w*|fresh\s+grad\w*(\s+welcome)?|urgent\s+hiring!?|hybrid|onsite|on-site|wfh|work\s+from\s+home|remote)\b/g, " ")
    .replace(/\b(jr|junior)\b\.?/g, "junior")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+(manila|makati|pasig|taguig|cebu|quezon city|qc|ncr|iloilo|davao|cubao|ortigas)\s*$/g, "")
    .trim();
}

/** Screen one pathway's candidates (or all of them; repeats are only looked for within a pathway). */
export function screenCandidates(rows: CandidateRow[], options: ScreenOptions): ScreenResult[] {
  const cutoff = monthsBefore(options.asOf, options.maxAgeMonths);
  const seen = new Map<string, string>(); // pathway|employer|title → first id
  const sameText = new Map<string, string>(); // pathway|title|date|experience → first id

  return rows.map((row) => {
    const reasons: string[] = [];
    let status: ScreenStatus = "keep";
    const raise = (s: ScreenStatus) => {
      const order: ScreenStatus[] = ["keep", "check", "repeat", "drop"];
      if (order.indexOf(s) > order.indexOf(status)) status = s;
    };
    const title = row.title;

    // Rule 3
    if (EXCLUDED_TITLE.test(title)) {
      reasons.push("Rule 3: the title has an excluded word (senior, lead, principal, manager, head, supervisor or architect).");
      raise("drop");
    }

    // Rule 2
    const minYears = minimumYears(row.experience);
    const entryTitle = ENTRY_TITLE.test(title) || (options.numberedLevelsAreEntry && NUMBERED_LEVEL.test(title));
    if (minYears !== null && minYears > options.maxMinimumYears) {
      if (/in\s+place\s+of|instead\s+of|or\s+equivalent/i.test(row.experience)) {
        reasons.push(`Rule 2: asks for ${minYears} years, but as an alternative to a degree. Read the page.`);
        raise("check");
      } else {
        reasons.push(`Rule 2: asks for at least ${minYears} years (more than ${options.maxMinimumYears}).`);
        raise("drop");
      }
    } else if (minYears === null && !entryTitle) {
      if (NUMBERED_LEVEL.test(title)) {
        reasons.push("Rule 2(c): no stated experience; the title has only a numbered level (I, 1, L1). Counted only if the team accepts numbered levels.");
      } else {
        reasons.push("Rule 2(c): no stated experience and no entry-level word in the title. Read the page.");
      }
      raise("check");
    }
    if (/\b\d+\s*(?:-|–|to)\s*([3-9]|\d{2})\s*(years?|yrs?)/i.test(row.experience) || /\bup\s+to\s+([3-9]|\d{2})\s*years?/i.test(row.experience)) {
      reasons.push("Rule 2: the stated range goes above 2 years; it counts only under the minimum-years reading.");
    }

    // Pooling
    if (/\bpool(ing)?\b/i.test(title)) {
      reasons.push("Posted 'for pooling' (no current opening).");
      raise(options.dropPooling ? "drop" : "check");
    }

    // Table 3.5 and rule 5
    const own = KEYWORDS[row.pathway];
    const others = (Object.keys(KEYWORDS) as PathwayId[]).filter((p) => p !== row.pathway && KEYWORDS[p].test(title));
    if (!own.test(title)) {
      reasons.push(`Table 3.5: the title has no ${row.pathway} keyword.`);
      raise("check");
    } else if (row.pathway === "SD" && BARE_DEVELOPER.test(title) && !/\b(software|web|mobile|front|back|full|application)\b/i.test(title)) {
      reasons.push("Table 3.5: a bare 'developer' title is not a listed keyword. Confirm software development duties.");
      raise("check");
    } else if (row.pathway === "DA" && /\bdata\s+engineer/i.test(title) && !/\b(junior|jr)\b/i.test(title)) {
      reasons.push("Table 3.5 lists 'junior data engineer' only; this data engineer title has no 'junior'.");
      raise("check");
    }
    if (others.length) {
      reasons.push(`Rule 5: the title also fits ${others.join(", ")}; assign it by its duties.`);
      raise("check");
    }
    if (row.pathway === "SA" && /\bbusiness\s+analyst\b/i.test(title) && !SA_IT_CONTEXT.test(title)) {
      reasons.push("Table 3.5: business analyst counts only in an IT or systems context. Check the duties.");
      raise("check");
    }

    // Rule 1
    if (/not shown|confirm/i.test(row.location) || row.location === "") {
      reasons.push("Rule 1: the Philippine location is not confirmed.");
      raise("check");
    } else if (/\b(us|usa|united states)\s+time|overseas|outside the philippines/i.test(`${row.location} ${row.notes}`)) {
      reasons.push("Rule 1: may be work for an overseas location.");
      raise("check");
    }

    // Age
    const posted = parseDate(row.postedDate);
    if (posted && posted < cutoff) {
      reasons.push(`Posted ${posted}, more than ${options.maxAgeMonths} months before ${options.asOf}: may have closed.`);
      raise("check");
    }

    // Rule 4: repeats within the pathway
    const employer = normalizeEmployer(row.employer);
    const normTitle = normalizeTitle(title);
    let repeatOf: string | null = null;
    if (employer) {
      const key = `${row.pathway}|${employer}|${normTitle}`;
      const first = seen.get(key);
      if (first) repeatOf = first;
      else seen.set(key, row.id);
    }
    const textKey = `${row.pathway}|${normTitle}|${posted ?? ""}|${row.experience.toLowerCase().replace(/\s+/g, " ")}`;
    if (!repeatOf && row.experience.trim() !== "" && posted) {
      const first = sameText.get(textKey);
      if (first) {
        reasons.push(`Rule 4: same title, date and requirement text as ${first} under another employer name; probably one job with a misread employer.`);
        raise("check");
      } else sameText.set(textKey, row.id);
    }
    if (repeatOf) {
      reasons.push(`Rule 4: same employer and job as ${repeatOf} (a repost or another city counts once).`);
      raise("repeat");
    }

    // Rule 6
    const needsSaving = !/\.pdf$|\.png$|\.jpe?g$/i.test(row.savedFile) || /snippet only|save as pdf/i.test(row.verified);

    return { id: row.id, pathway: row.pathway, status, repeatOf, minimumYears: minYears, needsSaving, reasons };
  });
}

export interface PathwaySummary {
  pathway: PathwayId;
  rows: number;
  keep: number;
  check: number;
  repeat: number;
  drop: number;
  /** BPO technical support accounts among keep + check (rule 6 of Table 3.5: at most a third). */
  bpo: number;
}

export function summarize(results: ScreenResult[], rows: CandidateRow[]): PathwaySummary[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return (["SD", "TS", "SA", "DA"] as PathwayId[]).map((pathway) => {
    const own = results.filter((r) => r.pathway === pathway);
    const count = (s: ScreenStatus) => own.filter((r) => r.status === s).length;
    const bpo = own.filter((r) => (r.status === "keep" || r.status === "check") && /\bbpo\b/i.test(byId.get(r.id)?.notes ?? "")).length;
    return { pathway, rows: own.length, keep: count("keep"), check: count("check"), repeat: count("repeat"), drop: count("drop"), bpo };
  });
}
