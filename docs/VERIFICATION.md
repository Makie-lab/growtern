# Verification Report (Phase 4): paper ↔ system, rubric, tests

Run on November 27, 2026 with the official Microsoft images on an x86-64 test machine:
`mcr.microsoft.com/mssql/azure-sql-db-server:latest` (Azure SQL Database container, engine 12.0.2000.8) and
`mcr.microsoft.com/mssql/server:2022-latest` (SQL Server 2022 CU28, 16.0.4325.4), with the PHP image built from the
repository's `Dockerfile` (PHP 8.3.37, ODBC Driver 18, pdo_sqlsrv 5.12).

## 1. Gate: are phases 1 to 3 complete?

| Phase | Requirement | Result |
|---|---|---|
| 1 | Paper changes listed, minimal | `PAPER_REVISIONS.md`: 6 required corrections + 2 required additions; 2 conditional; 7 optional; 4 lapses closed in the system instead of the paper |
| 1 | All system lapses fixed | S1–S25 fixed (`LAPSES.md`); remaining items need real data or the Mac (section 5) |
| 2 | Microsoft SQL + PHP only | One engine (T-SQL); PostgreSQL build removed from the main line (kept at tag `dual-engine-postgresql`) |
| 2 | Rubric items visible inside the system | *Database* page: Overview, Constraints, Relationships & ERD, Data dictionary, Stored procedures, Views, Triggers, Security |
| 3 | LMR and DDR generated | `LMR.pdf` (5 ERDs, schema, relationship types, normalization, delete rules); `DDR.pdf` (41 tables, 222 columns all described, 224 constraints, 53 relationships, 101 views, 56 routines, 7 triggers) |
| 4 | Paper ↔ system 1:1 | 64 requirements traced (`TRACEABILITY.md`): 57 match now, 5 after paper revisions (A1–A3, A6, B1, B2), 2 after researcher actions (verify the 52 resource links; set the final L<sub>fw</sub>) |

## 2. Automated tests

| Test | What it proves | Azure SQL Database container | SQL Server 2022 |
|---|---|---|---|
| `tests/sqlserver_scoring_engine_check.sql` | Scoring engine = hand calculations to 3 decimals (Section 3.5 Step 6), incl. P03 sample, ties, frozen answers, CHECK rule | 20/20 | 20/20 |
| `tests/statistics_check.sql` | Shapiro-Wilk W and p = SciPy for n = 3 to 25 | 11/11 | 11/11 |
| `tests/permission_check.php` | Web-app user: views and procedures allowed; SELECT/INSERT/UPDATE/DELETE/DROP on tables refused; TDE on; TLS required | 9/9 | 9/9 |
| `tests/smoke_test.sh` | A respondent completes consent and Parts I–V; every researcher page and every Database tab opens without a PHP error; CSV export works | all passed | all passed |
| Installer twice (`--if-missing`) | Restarting the system keeps the data and refreshes the permissions | passed | passed |
| SciPy cross-check on demo data | t-test, Friedman, Wilcoxon, Shapiro-Wilk, ICC(1,k) and its 95% CI | equal to 4 decimals | — |

## 3. Rubric

| Criterion | Weight | Evidence | Status |
|---|---|---|---|
| Use of constraints: PK, FK, UNIQUE, DEFAULT, CHECK | 15% | 41 PK, 53 FK, 16 UQ + 2 filtered unique indexes, 42 DF, 70 CHECK, all named; paper rules as CHECKs (no senior titles, BPO only in TS, grade present only when graded, expert eligibility, consent boxes) | Met |
| Table relationships and structure | 20% | 41 tables in 3NF; 49 one-to-many, 3 one-to-one, 1 recursive, many-to-many junctions, a ternary relationship; delete rules chosen per relation; 5 ERDs | Met |
| Systems functionality | 15% | Full Questionnaire A flow and researcher workflow; smoke test on both engines | Met (real postings still to import) |
| Maximize SP and views | 20% | 37 procedures, 19 functions, 101 views, 7 triggers; the app can only EXECUTE and SELECT views | Met |
| Explanation of SP | 20% | `Stored_Procedures.pdf` (purpose, parameters, steps, rules, examples, generated parameter list); source on the Database page | Met |
| Documentation: LMR, DDR | 10% | `LMR.pdf`, `DDR.pdf`, generated from the live catalog; same content on the Database page | Met (add to the paper as Appendix G, revision B1) |

## 4. 1:1 paper ↔ system

All 64 rows of `TRACEABILITY.md` have a system object and, where possible, an automated test. The rows that need a
paper revision before they match:

| # | Requirement | Paper revision |
|---|---|---|
| 59 | Front end / scoring engine / database | A1, A2 (Next.js / Supabase → PHP / Microsoft SQL) |
| 60 | Sample P03 computations | A3 (equal-weight ranks 1, 3, 2, 4; ρ<sub>EW</sub> = 0.80) |
| 62 | Tie rules | A6 |
| 63 | Database design documented | B1 (subsection 3.7 + Appendix G) |
| 64 | Extraction Sheet and L<sub>fw</sub> table in the appendices | B2 (Appendix H) |
| — | "anonymized" export wording; "10 to 18" profiles | A4, A5 |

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
| Running on the MacBook Air M2 (ARM64 image) | The test machine is x86-64 | Start the system once on the Mac (`MAC_SETUP.md`, Part D) |
| SQL Server 2022 under Rosetta | Needs Apple hardware | Only if you use `--sqlserver` |
| Docker Desktop's own compose run | The test machine has no Docker Desktop; the same images, commands and settings were run with Podman, and `docker compose config` validated both compose files | First start on the Mac |
| Online deployment (Azure SQL + Render) | No cloud accounts here | README, "Deploy online" |
| Real job postings, final L<sub>fw</sub>, verified resources | Need the researchers | Dashboard checklist |
