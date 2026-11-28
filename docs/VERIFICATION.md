# Verification Report (Phase 4): paper ↔ system, rubric, tests

Run on November 28, 2026 on an x86-64 test machine with the official Microsoft images
`mcr.microsoft.com/mssql/azure-sql-db-server:latest` (Azure SQL Database container, engine 12.0.2000.8) and
`mcr.microsoft.com/mssql/server:2022-latest` (SQL Server 2022 Developer, 16.0.4325.4). The web app is GrowTern's
Next.js UI (Next.js 16.2, Node.js 22, driver `mssql` 11 / `tedious` 18), run both directly (`next start`) and from
the image built from the repository's `Dockerfile`.

## 1. Gate: are phases 1 to 3 complete?

| Phase | Requirement | Result |
|---|---|---|
| 1 | Paper changes listed, minimal | `PAPER_REVISIONS.md`: 6 required corrections + 2 required additions; 3 conditional; 7 optional; 4 lapses closed in the system instead of the paper. Keeping Next.js means A1–A2 only replace "serverless scoring engine" and "Supabase" |
| 1 | All system lapses fixed | S1–S30 fixed (`LAPSES.md`); remaining items need real data or the Mac (section 6) |
| 2 | Microsoft SQL only; GrowTern UI kept | One engine (T-SQL). Only the parts the paper covers were replaced; GrowTern's other features are kept and marked as outside the study |
| 2 | Rubric items visible inside the system | *Research → Database* page: Overview, Constraints, Relationships & ERD, Data dictionary, Stored procedures, Views, Triggers, Security |
| 3 | LMR and DDR generated | `LMR.pdf` (5 ERDs, schema, relationship types, normalization, delete rules); `DDR.pdf` (42 tables, 230 columns all described, 233 constraints, 55 relationships, 102 views, 57 routines, 7 triggers) |
| 4 | Paper ↔ system 1:1 | 64 requirements traced (`TRACEABILITY.md`): 57 match now, 5 after paper revisions (A1–A3, A6, B1, B2), 2 after researcher actions (verify the 52 resource links; set the final L<sub>fw</sub>) |

## 2. Automated tests

| Test | What it proves | Azure SQL Database container | SQL Server 2022 |
|---|---|---|---|
| `tests/sqlserver_scoring_engine_check.sql` | Scoring engine = hand calculations to 3 decimals (Section 3.5 Step 6), incl. P03 sample, ties, frozen answers, CHECK rule | 20/20 | 20/20 (PHP round) |
| `tests/statistics_check.sql` | Shapiro-Wilk W and p = SciPy for n = 3 to 25 | 11/11 | 11/11 (PHP round) |
| `tests/permission-check.mjs` | Web-app user: views and procedures allowed; SELECT/INSERT/UPDATE/DELETE/DROP on tables refused; TDE on | 9/9 | 9/9 (PHP round) |
| `tests/smoke_test.sh` | A new account signs up, completes consent and Parts I–IV, sees the result, submits Part V; dashboard, report, career path, experts request, sign-out; every researcher page and every Database tab opens; CSV export works | all passed (`next start` and Docker image) | all passed |
| Installer twice (`node scripts/db-install.mjs --if-missing`, Docker image) | Restarting the system keeps the data and refreshes the permissions | passed | — |
| `next build` + TypeScript | The app compiles with no type errors | passed | — |
| SciPy cross-check on demo data | t-test, Friedman, Wilcoxon, Shapiro-Wilk, ICC(1,k) and its 95% CI | equal to 4 decimals | — |

The database scripts did not change between the PHP round (November 27) and this round except for the new table
`consultation_requests`, its procedure and view, and comment text, so the SQL Server 2022 SQL checks from the PHP
round still apply; the smoke test was rerun on both engines.

## 3. Rubric

| Criterion | Weight | Evidence | Status |
|---|---|---|---|
| Use of constraints: PK, FK, UNIQUE, DEFAULT, CHECK | 15% | 42 PK, 55 FK, 16 UQ + 2 filtered unique indexes, 44 DF, 74 CHECK, all named; paper rules as CHECKs (no senior titles, BPO only in TS, grade present only when graded, expert eligibility, consent boxes) | Met |
| Table relationships and structure | 20% | 42 tables in 3NF; 51 one-to-many, 3 one-to-one, 1 recursive, many-to-many junctions, a ternary relationship; delete rules chosen per relation; 5 ERDs | Met |
| Systems functionality | 15% | Full Questionnaire A flow and researcher workflow in the GrowTern UI; smoke test on both engines | Met (real postings still to import) |
| Maximize SP and views | 20% | 38 procedures, 19 functions, 102 views, 7 triggers; the app can only EXECUTE and SELECT views | Met |
| Explanation of SP | 20% | `Stored_Procedures.pdf` (purpose, parameters, steps, rules, examples, generated parameter list); source on the Database page | Met |
| Documentation: LMR, DDR | 10% | `LMR.pdf`, `DDR.pdf`, generated from the live catalog; same content on the Database page | Met (add to the paper as Appendix G, revision B1) |

## 4. 1:1 paper ↔ system

All 64 rows of `TRACEABILITY.md` have a system object and, where possible, an automated test. The rows that need a
paper revision before they match:

| # | Requirement | Paper revision |
|---|---|---|
| 59 | Front end / scoring engine / database | A1, A2 (serverless scoring engine / Supabase → stored procedures / Microsoft SQL; Next.js stays) |
| 60 | Sample P03 computations | A3 (equal-weight ranks 1, 3, 2, 4; ρ<sub>EW</sub> = 0.80) |
| 62 | Tie rules | A6 |
| 63 | Database design documented | B1 (subsection 3.7 + Appendix G) |
| 64 | Extraction Sheet and L<sub>fw</sub> table in the appendices | B2 (Appendix H) |
| — | "anonymized" export wording; "10 to 18" profiles | A4, A5 |

GrowTern features kept outside the study (free resources, categories, role comparison, practitioner directory) are
not in the paper. They do not read or write the study's answers; the practitioner directory is labelled as sample
profiles, and its consultation requests are stored apart from the respondents' records.

## 5. Phase 5: Google Form

The Google Form *Appendix D. Form A … Pre-Survey* was compared item by item with Appendix D and the system
(`GFORM_ALIGNMENT.md`). It is **not** aligned: it lacks Parts I and IV and the results step, places the SUS before any
use of the system, describes 3rd-year instead of 4th-year students, lets respondents continue after "I disagree",
repeats SD6 three times (24 instead of 22 ratings), and makes Part II answers required. Its shared texts are otherwise
identical (4 wording slips). Recommendation: collect data only through the system (no paper change); a corrected
pilot form can be generated with `tools/gform/FormA_aligned.gs`. The revised pilot form (rechecked the same day) fixed
the SD6 repeat, the required Part II answers and the e-mail option; 11 lapses and risks remain (`GFORM_ALIGNMENT.md`, section 6).

## 6. Not verified here

| Item | Why | What to do |
|---|---|---|
| Running the Next.js version on the MacBook Air M2 | The test machine is x86-64 (the PHP version already ran on the M2 with SQL Server 2022) | Start the system once on the Mac (`MAC_SETUP.md`, Part D) |
| Docker Desktop's own compose run | The test machine has no Docker Desktop; the same image, commands and settings were run with Podman | First start on the Mac |
| Online deployment (Azure SQL + Vercel) | No cloud accounts here | `ONLINE_SETUP.md` |
| Real job postings, final L<sub>fw</sub>, verified resources | Need the researchers | Dashboard checklist |
