/** Screening of candidate postings against Section 3.5 and Table 3.5. */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SCREEN_OPTIONS,
  minimumYears,
  normalizeEmployer,
  normalizeTitle,
  screenCandidates,
  summarize,
  type CandidateRow,
} from "@/lib/study/screening";

const options = { ...DEFAULT_SCREEN_OPTIONS, asOf: "2026-12-06" };
const row = (over: Partial<CandidateRow> & Pick<CandidateRow, "id" | "pathway" | "title">): CandidateRow => ({
  employer: "Example Co.",
  location: "Makati, National Capital Region, Philippines",
  postedDate: "2026-11-20",
  experience: "",
  notes: "",
  savedFile: "",
  verified: "",
  ...over,
});
const one = (r: CandidateRow, o = options) => screenCandidates([r], o)[0];

test("minimum years of experience are read from the posting text", () => {
  assert.equal(minimumYears("at least 2 years of experience as a reporting analyst"), 2);
  assert.equal(minimumYears("minimum of 2+ years of experience as an it business analyst"), 2);
  assert.equal(minimumYears("1-2 years of business analysis or related experience"), 1);
  assert.equal(minimumYears("At least 1-4 years of React.js work experience"), 1);
  assert.equal(minimumYears("college or shs graduate with at least 1-year of service desk"), 1);
  assert.equal(minimumYears("at least 2 year’s experience in data engineering"), 2);
  assert.equal(minimumYears("Minimum of 6 months of experience"), 0.5);
  assert.equal(minimumYears("Fresh Graduates Up to 3 years work experience"), 0);
  assert.equal(minimumYears("Typically requires 0- 2 years of related experience"), 0);
  assert.equal(minimumYears("3+ years' experience with microsoft sql server"), 3);
  assert.equal(minimumYears("Not stated in snippet"), null);
});

test("rule 3 drops excluded title words; rule 2 drops a minimum above 2 years", () => {
  assert.equal(one(row({ id: "SD-1", pathway: "SD", title: "Senior Software Engineer" })).status, "drop");
  assert.equal(one(row({ id: "TS-1", pathway: "TS", title: "Technical Support Engineer", experience: "3+ years of relevant technical support experience" })).status, "drop");
  assert.equal(one(row({ id: "TS-2", pathway: "TS", title: "IT Support Engineer", experience: "at least 2 years of experience" })).status, "keep");
});

test("a degree alternative is checked, not dropped", () => {
  const r = one(row({ id: "DA-1", pathway: "DA", title: "Associate Data Engineer", experience: "neering (computer/telecommunication) or 4-8 years experience in place of a degree." }));
  assert.equal(r.status, "check");
});

test("rule 2(c): no stated experience needs an entry-level title word; numbered levels are a team decision", () => {
  assert.equal(one(row({ id: "TS-3", pathway: "TS", title: "Junior IT Support" })).status, "keep");
  assert.equal(one(row({ id: "TS-4", pathway: "TS", title: "Service Desk Analyst" })).status, "check");
  const l1 = row({ id: "TS-5", pathway: "TS", title: "SERVICE DESK ANALYST L1" });
  assert.equal(one(l1).status, "check");
  assert.equal(one(l1, { ...options, numberedLevelsAreEntry: true }).status, "keep");
});

test("Table 3.5 and rule 5: titles without a keyword, and titles that fit two pathways, are checked", () => {
  assert.match(one(row({ id: "DA-2", pathway: "DA", title: "Junior Application and SQL Developer" })).reasons.join(" "), /Rule 5: .*SD/);
  assert.equal(one(row({ id: "DA-3", pathway: "DA", title: "Data Engineer", experience: "minimum 1 year of experience" })).status, "check");
  assert.equal(one(row({ id: "SA-1", pathway: "SA", title: "Business Analyst (Fraud Analyst)", experience: "at least 1 to 2 years" })).status, "check");
  assert.equal(one(row({ id: "SA-2", pathway: "SA", title: "IT Business Analyst", experience: "fresh graduates welcome" })).status, "keep");
});

test("old postings, unconfirmed locations and pooling posts are flagged", () => {
  assert.equal(one(row({ id: "SD-2", pathway: "SD", title: "Junior Web Developer", postedDate: "index date 2026-01-13" })).status, "check");
  assert.equal(one(row({ id: "SD-3", pathway: "SD", title: "Junior Java Developer", location: "Not shown in snippet" })).status, "check");
  assert.equal(one(row({ id: "TS-6", pathway: "TS", title: "Technical Support | ITSD | Clark, Pampanga | For Pooling" })).status, "drop");
});

test("rule 4: the same employer and job in another city counts once; a matching job under another employer is checked", () => {
  const results = screenCandidates(
    [
      row({ id: "TS-29", pathway: "TS", title: "Technical Support Representative 1", employer: "Dexcom Philippines", experience: "0- 2 years" }),
      row({ id: "TS-30", pathway: "TS", title: "Technical Support Representative 1", employer: "Dexcom Philippines", location: "Cebu, Central Visayas, Philippines", experience: "0- 2 years" }),
      row({ id: "DA-23", pathway: "DA", title: "Junior Application and SQL Developer", employer: "Valley Medical Center", postedDate: "2026-11-25", experience: "2+ years of experience in sql development" }),
      row({ id: "DA-24", pathway: "DA", title: "Junior Application and SQL Developer", employer: "SGS", postedDate: "2026-11-25", experience: "2+ years of experience in sql development" }),
    ],
    options,
  );
  assert.equal(results[1].status, "repeat");
  assert.equal(results[1].repeatOf, "TS-29");
  assert.match(results[3].reasons.join(" "), /DA-23/);
  assert.equal(results[3].status, "check");
});

test("normalizing employers and titles for the repeat check", () => {
  assert.equal(normalizeEmployer("Systemantech (inferred: employer not shown in snippet)"), "systemantech");
  assert.equal(normalizeEmployer("Not shown in snippet"), "");
  assert.equal(normalizeTitle("Junior IT Support (Open for Fresh Graduates)"), "junior it support");
  assert.equal(normalizeTitle("Jr IT Service Desk (Open for fresh graduates)"), "junior it service desk");
});

test("the summary counts statuses and the BPO share per pathway", () => {
  const rows = [
    row({ id: "TS-a", pathway: "TS", title: "Junior IT Support", notes: "BPO account." }),
    row({ id: "TS-b", pathway: "TS", title: "Senior IT Support" }),
  ];
  const ts = summarize(screenCandidates(rows, options), rows).find((s) => s.pathway === "TS")!;
  assert.deepEqual([ts.rows, ts.keep, ts.drop, ts.bpo], [2, 1, 1, 1]);
});
