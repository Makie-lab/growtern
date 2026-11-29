# Phase 2: Lapses and proposed fixes

Status: **approved on 29 November 2026 and implemented on branch `research-alignment`**, except the items that wait for research inputs (see [Outcome](#outcome)). This is the list as approved; the decisions in Section G are final.

Scope: the system on `main` (identical to branch `research-alignment`, apart from the Phase 1 report) compared with Chapters 1 to 3 and Appendices D, E and F. Every fix keeps the study's objective and method: an assessment of each respondent's competency gaps against four pathways, with free learning resources linked to those gaps.

- **Severity.** Critical: breaks the privacy promise in the consent. High: changes a result or contradicts the method. Medium: an adviser, panel or ethics reviewer will likely ask. Low: wording or maintenance.
- **Source.** Paper: the paper requires it. Paper gap: the paper is silent and the system still needs a rule. Better: an improvement beyond the paper, for your decision.

## A. Questionnaire A (the instrument)

| # | Sev | Lapse on `main` | What the research requires | Proposed fix | Source |
|---|---|---|---|---|---|
| A1 | High | Pathways are Data Analytics, Software Development, Networking and Cybersecurity (`src/data/assessment/pathways.ts`). | Software Development, Technical Support, Systems Analysis and Data. Networking and Cybersecurity are excluded on purpose (Ch. 1). | Use the four paper pathways and their 22 competencies (SD1 to DA5), kept in one data file so that a competency replaced after the posting check still keeps 22 items (3.4). | Paper |
| A2 | High | The input is 200 four-option knowledge questions with answer keys and difficulty weights (`src/data/assessment/questions/*`). | Part III: 22 self-ratings, each with its own five level descriptions (App. D). | Replace the test form with Part III: one card per competency, the five App. D descriptions as the choices, all 22 required. | Paper |
| A3 | High | No grade intake. | Part IV: 17 courses (Table 3.3); a grade from 1.00 to 3.00 in 0.25 steps, or "Not yet taken or in progress", or "Did not pass or not taken"; the required box "I copied my grades from my official grade record". | Add Part IV exactly as App. D, with one answer per course. Submission is blocked until all 17 rows and the box are answered. | Paper |
| A4 | High | No consent step. | The full App. D statement; two required boxes (eligibility, participation) and one optional box (expert review). Nobody continues without the two required boxes. | Add the consent step before Part I. Store which boxes were ticked, when, and the statement version, since RA 10173 requires consent to be evidenced by written, electronic or recorded means. | Paper |
| A5 | High | No Part I. The profile asks "Student / Graduate / Employee", school or company, and city (`src/components/account/ProfileForm.tsx`). | Respondent status (two options), graduation month and year, and for fresh graduates an optional current-job pathway (seven options, no job title or employer). | Add Part I as App. D. Remove "Employee", school and city from study accounts, because the consent's list of data collected does not include them. The "I am a ..." choice on `/explore` stays a browser-only website preference. | Paper |
| A6 | High | No Part II. | C1 to C10 and S1 to S10, each list with an "Others (please specify)" row. Checking nothing is allowed. | Add Part II with optional checkboxes and the two "Others" text boxes. | Paper |
| A7 | High | No Part V, and nothing stops usability items from being answered before the results. | SUS items 1 to 10 and item 11, answered only after viewing the results. SUS = 2.5 × [Σ(odd − 1) + Σ(5 − even)]. | Add Part V, unlocked only after the results page has been opened. Compute the SUS score with the App. D formula and store item 11 separately. | Paper |
| A8 | Medium | Partial submissions are scored. In testing, a test with 2 of 50 items answered still produced a career result. | "Incomplete or duplicate responses will not be counted" (Ch. 1, Scope). | Check completeness on the server for Parts I, III, IV and V. Part II stays optional. | Paper |

## B. Scoring engine

| # | Sev | Lapse on `main` | What the research requires | Proposed fix | Source |
|---|---|---|---|---|---|
| B1 | High | AHP judgments are typed in by hand and turned into weights when the module loads (`build()` in `pathways.ts`). | "No person enters pairwise judgments." Weights and CR are computed once by the researchers from posting frequency scores and stored before data collection (3.1; 3.5 Phase 1 Step 3; 3.6.1 and 3.6.2). | A researcher script reads the coded postings (CSV) and produces one frozen model file: F(i), the Table 3.6 matrix, weights, λmax, CI, CR, the bootstrap (1,000 resamples with a recorded seed), direct-rating and equal weights, and R<sub>i,p</sub> (3.6.5). The scoring engine only reads that file. | Paper |
| B2 | Medium | Weights come from the principal eigenvector, and a matrix passes when CR < 0.10 (`src/lib/ahp.ts`). | Column normalization and row averages (3.6.3); a matrix passes when CR ≤ 0.10 (3.6.4). | Use the 3.6.3 formula and the ≤ 0.10 rule in the script. | Paper |
| B3 | High | No composite score. | G<sub>i</sub> from Table 3.7; C<sub>i,p</sub> = (A<sub>i</sub> + G<sub>i</sub>)/2; A<sub>i</sub> alone when no mapped course has a final grade (always for SD4, SD5, TS3, TS5, TS6, SA4 and SA5). | Implement 3.6.6 and the App. D scoring rule exactly. | Paper |
| B4 | High | Ranks 12 careers with career-specific weights and a "confidence" label (`src/lib/scoring.ts`). | The readiness ranking: the four pathways ordered by S<sub>p</sub> = Σ w<sub>i,p</sub>·C<sub>i,p</sub> (maximum 5.0). | Replace career fit with S<sub>p</sub> and the readiness ranking. | Paper |
| B5 | High | No required levels, requirement fit or gaps. "Focus areas" are the two lowest scores. | RF<sub>p</sub> = 100% × Σ w·min(C/R, 1); Deficit = max(0, R − C); gaps ranked by w·Deficit; the three largest per pathway. | Implement all three. Show RF<sub>p</sub> beside S<sub>p</sub>; RF<sub>p</sub> does not change the ranking. | Paper |
| B6 | High | No gap-linked resources. The website's 106 resources are tagged by job role only, and some are not free (for example the AWS Associate and ISTQB exams). | Two to three free resources per competency, each tagged to one competency code, checked and dated before data collection. The system does not record which ones are opened. | A separate list of 44 to 66 resources keyed by competency code with a "checked on" date, shown under each pathway's three largest gaps. Links stay plain, with no click tracking, as now. I can draft candidates; the researchers check and date each one. | Paper |
| B7 | Medium | The paper has no tie rule (Phase 1, R5). | None stated. | Proposed rule: compare S<sub>p</sub> rounded to 6 decimals; tied pathways share the average rank (as in App. F item 4); show tied pathways in paper order (SD, TS, SA, DA) with a "tied" label; when s system pathways and t expert pathways tie for first, top-1 credit = (pathways in both groups) / (s × t); equal weighted gaps are ordered by weight, then by code. Add the same sentences to the paper. | Paper gap |
| B8 | High | No tests. | The scoring engine is checked against a spreadsheet with at least 10 test profiles (all-1 and all-5 ratings, missing grades, tied scores) and must match to three decimals (3.5 Phase 1 Step 6). | An automated test suite with at least 10 profiles, plus the same profiles in a spreadsheet with formulas that the researchers can open. | Paper |
| B9 | Medium | Nothing stops the weights or levels from changing during data collection. | Weights, levels and resources are stored before data collection and are not changed afterward. | Store the model version and checksum with every response. Refuse to start the main collection with a changed model. Label the provisional pilot model clearly. | Paper |

## C. Results and app pages

| # | Sev | Lapse on `main` | What the research requires | Proposed fix | Source |
|---|---|---|---|---|---|
| C1 | High | The results page shows % correct, correct/incorrect/skipped, an AHP score out of 100, level labels, a career with a confidence label, an answer review and sample experts. | Readiness ranking, S<sub>p</sub> and RF<sub>p</sub> per pathway, ranked gaps, and resources for the three largest gaps of each pathway. The output is a snapshot of current readiness, not a final verdict, and complements human advising (Ch. 1, Scope). | Rebuild the result content in the same card style. Add the "snapshot, not a verdict" note and the link to Part V. | Paper |
| C2 | Medium | The Career Path page ranks all 12 careers. Its AHP explainer shows the hand-entered matrices. | Four pathways only. | Show the readiness ranking. Keep the AHP explainer, but show the posting-based F(i), matrices, weights and CR. | Paper |
| C3 | Medium | The printable report shows the old content. | Same as C1. | Give it the same content as the new results page, owner-only (E3). | Paper |
| C4 | Medium | The feature hub (`/`) describes a 200-item test, the old pathways and experts. | Same as C1. | Update the hub's text and cards to describe Questionnaire A and the readiness ranking, keeping the layout. | Paper |
| C5 | Medium | "Retake" and "New test" buttons; the dashboard combines the latest attempt of each pathway. | One response per respondent (D1). | The dashboard shows progress through consent, Parts I to IV, results and Part V, plus the result link and the data rights in E8. | Paper |

## D. Data collection and research workflow

| # | Sev | Lapse on `main` | What the research requires | Proposed fix | Source |
|---|---|---|---|---|---|
| D1 | High | Unlimited retakes; each one creates a new record. | Duplicate responses are not counted. | One Questionnaire A response per account. Answers can be edited until Part IV is submitted, then become read-only. | Paper |
| D2 | Medium | No way to keep pilot records apart (Phase 1, R6). | A pilot test with about 10 non-respondents checks wording and completion time (3.4). | A pilot mode switched on by the researchers: pilot consent wording, records tagged "pilot" and left out of exports, and one command that deletes pilot data before the main collection. | Paper gap |
| D3 | Medium | Only the test duration is recorded. | The pilot measures completion time; App. D states 30 to 40 minutes. | Record timestamps for consent, each part, the first view of the results, and Part V. | Paper |
| D4 | Low | No straight-lining flag. | Responses with the same self-rating on all 22 items are flagged and kept (3.6.12). | Add the flag to the export. | Paper |
| D5 | High | No researcher export. | Pseudonymized records keyed by UUID are exported for analysis (3.5 Phase 3 Step 4). Profile cards show only status, grades and self-ratings (App. F). | A researcher-only command-line export: one row per respondent keyed by UUID with no e-mail; the UUID-to-account key in a separate file; an optional profile-card export of consenting complete responses. | Paper |
| D6 | Medium | No end-of-study deletion. | Data are deleted after the study (App. D; 3.5 Phase 2). | A purge command that deletes all respondent data and keys. | Paper |

## E. Accounts and privacy (Phase 3: only the owner can open an account)

| # | Sev | Lapse on `main` | What the research requires | Proposed fix | Source |
|---|---|---|---|---|---|
| E1 | Critical | No password. Signing in with someone else's e-mail opens their account (`src/app/api/auth/session/route.ts`; `upsertProfileByEmail` in `src/lib/db.ts`). Confirmed in testing. | "Only the researchers can access your individual responses" (App. D). | Sign-up and sign-in with e-mail and password. Passwords hashed with scrypt from Node's built-in crypto; a minimum length; one error message for a wrong e-mail or password; a delay after repeated failures. | Paper |
| E2 | Critical | The session cookie is the raw user ID, so a forged cookie is accepted. No `Secure` flag; valid for 30 days. Confirmed in testing. | Same as E1. | A random 256-bit session token whose SHA-256 hash alone is stored; `HttpOnly`, `SameSite=Lax`, `Secure` over HTTPS; expiry after 7 days or at sign-out; a new token at every sign-in; an Origin check on every request that changes data. | Paper |
| E3 | Critical | `/reports/[id]` opens without signing in and shows the user's name and results (`src/app/reports/[id]/route.ts`; `getAttemptForReport`). Confirmed in testing. | Same as E1. | Allow only the owner, as the results page already does; send `Cache-Control: no-store`; leave the name off the report. | Paper |
| E4 | High | All data sit in one plain-text JSON file (`.data/growtern.json`, file mode 644). Account details and answers share the file, and result e-mails are copied into it. | Supabase PostgreSQL; answers stored encrypted, linked to a random UUID, apart from the account details (3.1; App. D). | Local: Microsoft SQL Server. Hosted later: Supabase PostgreSQL (decision G1). One table design in both engines: `accounts` (name, e-mail, password hash) kept apart from `respondents` (random UUID) and `responses` (answers and scores encrypted with AES-256-GCM in the app, key in `.env` and never in the database), with a separate link table from account to UUID. App-level encryption is needed because SQL Server Express has no Transparent Data Encryption (tested). On Supabase, row-level security is on for every table with no public policies, so Supabase's public API key reads nothing. | Paper |
| E5 | Medium | The profile asks for school or company and city, and offers "Employee". | Data collected are Parts I to V and "the details needed for your system account" (App. D). | Standard account (decision G4): full name, e-mail, password and password confirmation at sign-up; e-mail and password at sign-in; a profile with the name (editable), the e-mail, password change and sign-out. No school, city or student number. Suggest adding "your name and e-mail address" to App. D's list of data collected. | Paper |
| E6 | High | A consultation request sends the user's name, e-mail and result summary to an expert (`src/app/api/experts/requests/route.ts`; `src/lib/email.ts`). The 8 expert profiles are samples with example.com addresses. | Only the researchers see individual responses. Field experts stay blind to system output and must not know the respondents (App. E). | Study mode (decision G2): one setting, `STUDY_MODE=on` in `.env`, removes the Experts links from every menu, the home page and the results page, makes `/experts` and its request API return "not found", and deletes nothing. `STUDY_MODE=off` and a restart bring the page back as it is on `main`. | Paper |
| E7 | Medium | Every test triggers a result e-mail. The placeholder prints the address in the server log and stores the message. | The consent does not mention e-mail, and an e-mail service would be another processor. | No result e-mails during the study. Results stay in the account. | Paper |
| E8 | High | No way to download, withdraw or delete one's data, and the e-mail cannot be corrected. | App. D lists the RA 10173 rights: to access, correct, and withdraw before data analysis. | "Download my data" and "Withdraw and delete my responses" in the account. Withdrawal closes when analysis starts (a researcher setting). Answers can be edited until submission. | Paper |
| E9 | Medium | In-progress answers are kept in the browser's localStorage, not under the account (`src/components/assessment/AssessmentRunner.tsx`). On a shared lab computer the next user's browser still holds them. | None stated. | Save drafts on the server, encrypted, under the account. Clear browser copies on submit and at sign-out. | Better |
| E10 | Low | Every page loads fonts from Google (`src/app/globals.css`, line 1). This sends each visitor's IP address to Google, and the fonts fail when offline. | None stated. | Self-host Inter and Instrument Serif. The look stays the same. | Better |
| E11 | Low | The mobile app layout has no visible sign-out. | None stated. | Add sign-out to the mobile account page. | Better |
| E12 | Medium | No password reset path. | None stated. | Local: a researcher command resets a password after confirming the person's identity. Hosted (later): reset by e-mail through a provider named in the consent. | Better |
| E13 | Medium | Applies only when hosted online: the hosting providers process personal data, while the consent says only the researchers can access responses. | NPC guidance on disclosing personal information processors. | Before hosting, add one sentence to App. D that names the providers. Phase 3.1 keeps the system local for now. | Paper gap |

## F. Build and maintenance

| # | Sev | Lapse on `main` | Proposed fix |
|---|---|---|---|
| F1 | Low | `npm run lint` fails: ESLint 9 finds no `eslint.config.mjs`. | Add the Next.js flat ESLint config. |
| F2 | Low | The README describes the 200-item test and the placeholders. | Update it after the fixes. |
| F3 | Low | `db/schema.sql` is unused and has no row-level security. | Replace it with the new schema (E4). |

## G. Decisions (final, 29 November 2026)

| # | Decision | Status |
|---|---|---|
| G1 | Database | **Decided:** Microsoft SQL Server locally; Supabase PostgreSQL when hosted. |
| G2 | Experts page during the study | **Decided:** hidden by study mode (E6). |
| G3 | 200-item knowledge test and 12-career ranking | **Decided:** removed from this branch; they stay on `main`. |
| G4 | Account | **Decided:** standard account with the user's name (E5). |
| G5 | Earlier `thesis-system` branch | **Decided:** not merged. Only its Appendix D text (all 185 strings checked against the attached Appendix D), its resource candidates and its table design were reused. |
| G6 | Job-posting data | **Open.** Needed for the final weights and required levels. The researchers run `npm run model:build` on the coded postings (CSV without employer names, kept out of Git). |
| G7 | Stored procedures for the defense rubric | **Decided:** there is no rubric yet, so the logic stays in the TypeScript scoring engine; no stored procedures. |

## Design that follows from G1

- **Scoring engine:** TypeScript in the Next.js server, as Section 3.1 describes ("serverless scoring engine"). One copy serves both databases.
- **Database layer:** one set of data functions with two drivers, `mssql` for SQL Server and `pg` for Supabase, chosen in `.env`. Two schema files with the same tables, keys and constraints: `database/mssql/` (T-SQL) and `database/postgres/` (PostgreSQL; `002_supabase_security.sql` turns on row-level security).
- **Local SQL Server:** SQL Server 2022 Express (free and licensed for real use). On Windows it installs directly. On a Mac it runs in Docker Desktop (the official container). A setup script creates the database, a least-privilege app login and the tables.
- **Encryption:** answers and scores encrypted in the app with AES-256-GCM. SQL Server Express has no Transparent Data Encryption (tested on SQL Server 2022 Express).
- **Testing:** SQL Server 2022 Express and Developer both run in my sandbox, so every test runs against SQL Server here. The PostgreSQL schema is tested on an embedded PostgreSQL here. Real Supabase is tested only when hosting is approved.
- **Moving to Supabase later:** run the PostgreSQL schema in a Supabase project, change `.env`, deploy. Pilot data are deleted before the main collection, so no data copy is expected. A one-time copy script is possible if needed.
- **Paper wording:** Sections 3.1 and 3.5 (Phase 1 Step 6) name only Supabase PostgreSQL. Add that local runs use Microsoft SQL Server.

## H. Proposed order after approval

1. Accounts, sessions, storage and encryption on SQL Server, with the PostgreSQL schema kept in step (E1 to E5, E8).
2. Questionnaire A and the scoring engine with tests (A1 to A8, B1 to B5, B7 to B9). Until the postings arrive, a provisional pilot model (equal weights, required level 3) is used and labelled as such.
3. Results, resources, study mode and app pages (B6, C1 to C5, E6).
4. Researcher tools: model script, export, pilot mode and purge (D1 to D6).
5. Phase 3 check (full stack, owner-only access tests), then the Phase 4 local zip. No hosting until you approve it.

## Outcome

| Items | State on `research-alignment` |
|---|---|
| A1 to A8 | Done. Questionnaire A as in Appendix D (185 strings checked), server-side completeness checks, Part V after the results. |
| B1, B2, B9 | Done as tools: `npm run model:build` (checked against an independent Python implementation) and the model checksum stored with every response. The final model waits for G6; the pilot uses the provisional model, labelled as such. |
| B3 to B5, B7, B8 | Done. 41 scoring checks against an independent Python reference (16 profiles). B7 tie rules in effect; the same rule now also decides the bootstrap top-weight check. |
| B6 | 52 candidates (2 to 3 per competency), all links answered on 29 November 2026. Waiting for the researchers' check and date (`checkedOn`). |
| C1 to C5 | Done. |
| D1 to D6 | Done (`study:export`, `study:cards`, `study:purge`, pilot mode). D2 pilot consent wording is a draft for the adviser to confirm. |
| E1 to E11 | Done, and tested over HTTP on SQL Server 2022 and 2025 Express (see the Phase 3 report). |
| E12 | Local: `npm run account:reset-password`. Reset by e-mail waits for hosting. |
| E13 | Waits for hosting (one sentence in Appendix D naming the providers). |
| F1 to F3 | Done. |

