/**
 * Questionnaire A, Parts I, II and V (Appendix D), copied word for word.
 */

// ───────────────────────── Part I. Demographic Profile ─────────────────────────

export type RespondentStatus = "graduating" | "fresh_graduate";

export const RESPONDENT_STATUS_OPTIONS: { value: RespondentStatus; label: string; detail: string }[] = [
  { value: "graduating", label: "BSIT Graduating Student", detail: "4th-year BSIT student enrolled this academic year" },
  { value: "fresh_graduate", label: "BSIT Fresh Graduate", detail: "graduated within the last 12 months" },
];

export const GRADUATION_DATE_PROMPT =
  "Graduation date (month and year): expected graduation date if you are a BSIT Graduating Student, or actual graduation date if you are a BSIT Fresh Graduate";

export type CurrentJobPathway = "SD" | "TS" | "SA" | "DA" | "other_it" | "non_it" | "not_working";

export const CURRENT_JOB_PROMPT =
  "For BSIT Fresh Graduates only (optional): Which pathway is your current job in? Choose one. Do not write your job title or employer.";

export const CURRENT_JOB_OPTIONS: { value: CurrentJobPathway; label: string }[] = [
  { value: "SD", label: "Software Development (including web and mobile)" },
  { value: "TS", label: "Technical Support" },
  { value: "SA", label: "Systems Analysis" },
  { value: "DA", label: "Data (analytics and database)" },
  { value: "other_it", label: "Other IT job" },
  { value: "non_it", label: "Non-IT job" },
  { value: "not_working", label: "Not working now" },
];

export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// ─────────── Part II. Challenges and Strategies in Choosing an IT Career Pathway ───────────

export const PART2_DIRECTIONS =
  "Check the box beside each statement that applies to you. Check all that apply. Leave the box blank if the statement does not apply to you. If your answer is not listed, write it in the \u201cOthers\u201d row.";

export type ChallengeCode = "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7" | "C8" | "C9" | "C10";
export type StrategyCode = "S1" | "S2" | "S3" | "S4" | "S5" | "S6" | "S7" | "S8" | "S9" | "S10";

export const CHALLENGES: { code: ChallengeCode; text: string }[] = [
  { code: "C1", text: "I am unsure which IT career pathway fits my current skills." },
  { code: "C2", text: "I find it hard to judge my own level in technical skills." },
  { code: "C3", text: "I do not know the specific competencies that entry-level IT jobs require." },
  { code: "C4", text: "The career guidance I received in school was too general for my situation." },
  { code: "C5", text: "My academic preparation does not fully match what employers ask for in job postings." },
  { code: "C6", text: "There are too many IT career options for me to compare." },
  { code: "C7", text: "I lack confidence that I can succeed in the IT pathway I want." },
  { code: "C8", text: "Financial concerns limit the IT pathways I can consider." },
  { code: "C9", text: "I do not know which of my weak skills to improve first." },
  { code: "C10", text: "I lack a portfolio of projects that shows my skills for a specific pathway." },
];

export const STRATEGIES: { code: StrategyCode; text: string }[] = [
  { code: "S1", text: "I read job postings to learn what employers require." },
  { code: "S2", text: "I ask my professors for career advice." },
  { code: "S3", text: "I ask IT professionals about their jobs." },
  { code: "S4", text: "I use online career tests or career recommendation tools." },
  { code: "S5", text: "I compare my grades in major courses to decide which pathway suits me." },
  { code: "S6", text: "I list or rate my own skills to see where I am strong." },
  { code: "S7", text: "I take online courses to explore a pathway." },
  { code: "S8", text: "I use my OJT or internship experience to decide on a pathway." },
  { code: "S9", text: "I choose a pathway based on my personal interests." },
  { code: "S10", text: "I consider salary and job demand information when choosing a pathway." },
];

export const OTHERS_LABEL = "Others (please specify):";

// ───────────────────────── Part III and IV directions ─────────────────────────

export const PART3_DIRECTIONS = [
  "For each competency, read the five level descriptions and write the number (1 to 5) of the one that best describes you now. Answer honestly. Your answers are not graded, and a realistic rating gives you a more useful recommendation.",
  "All 22 competencies use the same five levels. The descriptions under each competency show what each level means for that competency. If the general level and the specific description seem different, follow the specific description.",
];

export const PART4_DIRECTIONS = [
  "Enter your final grade in each listed course that you completed up to the end of the previous semester, using the PUP grading system (1.00, 1.25, 1.50, 1.75, 2.00, 2.25, 2.50, 2.75, or 3.00). If a course has no final grade, check one of the two boxes instead:",
  "Copy each grade from your official grade record (for example, the PUP Student Information System or your printed copy of grades). Do not guess a grade. The course titles below follow the PUPQC BSIT curriculum (2022 onward).",
];

export const PART4_NO_GRADE_NOTES: { label: string; text: string }[] = [
  {
    label: "Not yet taken or in progress",
    text: "the course is still ahead in your program, or you are taking it this semester. This applies mostly to BSIT Graduating Students. It is not counted as a weakness.",
  },
  {
    label: "Did not pass or not taken",
    text: "you took the course but did not pass it, or you did not take it and will not take it (for example, an elective you did not choose).",
  },
];

export const PART4_CONFIRMATION = "I copied my grades from my official grade record. (required)";

export const SCORING_RULE =
  "Each final grade is converted to a score: 1.00 = 5.0; 1.25 to 1.50 = 4.0; 1.75 to 2.00 = 3.0; 2.25 to 2.50 = 2.0; 2.75 to 3.00 = 1.0. The grade score of a competency (Gi) is the average of the converted grades of its mapped courses that have a final grade. Courses checked as \u201cNot yet taken or in progress\u201d or \u201cDid not pass or not taken\u201d are left out of Gi. The composite score is Ci,p = (Ai + Gi) / 2, where Ai is the Part III self-rating. A competency with no passed mapped course, for either reason, uses the self-rating alone (Ci,p = Ai). This always applies to SD4, SD5, TS3, TS5, TS6, SA4, and SA5, which have no mapped course; to DA3 and DA5 when the elective has no final grade; and, for BSIT Graduating Students, to any competency whose mapped courses are all still ahead or in progress.";

// ───────────────── Part V. System Usability Scale (SUS) and Additional Item ─────────────────

export const PART5_SOURCE =
  "Source: standard 10-item System Usability Scale (items 1 to 10). Item 11 is a separate item for this study and is not part of the SUS.";

export const PART5_DIRECTIONS =
  "Answer this part only after the system has generated your results and you have viewed them. Check the box that shows how much you agree with each statement. 1 = Strongly Disagree to 5 = Strongly Agree.";

export const SUS_ITEMS: string[] = [
  "I think that I would like to use this system frequently.",
  "I found the system unnecessarily complex.",
  "I thought the system was easy to use.",
  "I think that I would need the support of a technical person to be able to use this system.",
  "I found the various functions in this system were well integrated.",
  "I thought there was too much inconsistency in this system.",
  "I would imagine that most people would learn to use this system very quickly.",
  "I found the system very cumbersome to use.",
  "I felt very confident using the system.",
  "I needed to learn a lot of things before I could get going with this system.",
];

export const ITEM_11 = "The results told me what to do next.";

export const LIKERT_LABELS = ["Strongly Disagree", "Disagree", "Neutral", "Agree", "Strongly Agree"];

/**
 * SUS = 2.5 × [Σ(odd responses − 1) + Σ(5 − even responses)] (Appendix D, Part V).
 * `responses` holds items 1 to 10 in order, each 1 to 5.
 */
export function susScore(responses: number[]): number {
  if (responses.length !== 10) throw new Error("SUS needs 10 responses");
  let sum = 0;
  responses.forEach((r, i) => {
    if (!Number.isInteger(r) || r < 1 || r > 5) throw new Error("SUS responses must be 1 to 5");
    sum += i % 2 === 0 ? r - 1 : 5 - r;
  });
  return sum * 2.5;
}
