# Phase 1 — Lapses found in the research papers and the system

Reviewed on November 26, 2026: the manuscript (Chapters 1–3 and References), Appendix D (Questionnaire A),
Appendix E (Questionnaire B), Appendix F (Questionnaire C), and the system on `main` of `Makie-lab/growtern`
(Next.js app, last deployed October 16, 2026); in a second round on November 27, 2026, the PHP + Microsoft SQL
system; and in a third round, the current system: GrowTern's Next.js UI on the same Microsoft SQL database
(branch `thesis-system`).

The attached workbook `Job-Posting-Candidate-List-COMBINED.xlsx` arrived as unreadable compressed bytes, so its posting
counts and codes could not be checked. The new system ships with clearly flagged **sample** postings until the real coded
postings are imported (see `docs/templates/`).

Severity: **High** = changes a result or contradicts the method; **Medium** = a panel will likely ask; **Low** = wording/format.

## A. Research papers

| # | Where | Lapse | Severity | Fix |
|---|---|---|---|---|
| P1 | Ch. 3, 3.1 and 3.5 Phase 1 Step 6 | The paper describes a Next.js front end with a **serverless scoring engine** and **Supabase**. The defense system keeps the Next.js front end, but the scoring engine is stored procedures in **Microsoft SQL** (Azure SQL Database online). | High | Revise two phrases (`PAPER_REVISIONS.md` A1–A2). |
| P2 | App. F, Section 6 (sample P03) | The equal-weight ranks are wrong. Equal weights do not depend on postings, so they can be computed from the card: SD 3.653, TS 2.458, SA 3.300, DA 2.400 → ranks **1, 3, 2, 4**, not 1, 2, 3, 4. Then Σd² = 2 and **ρ<sub>EW</sub> = 0.80**, not 0.40. Only the AHP and direct-rating ranks can be "illustrative". Verified by the scoring-engine checks T7–T9. | High | Correct the equal-weight row, d row and ρ<sub>EW</sub>, or change the card values. |
| P3 | Whole paper | Chapters 4 (Results) and 5 (Summary, Conclusions, Recommendations) are not in the manuscript; the population (98 + 95) is still "assumed, to be confirmed". For a **final** defense these are expected. | High | Add Ch. 4–5 after data collection; replace "assumed" with registrar counts. |
| P4 | Whole paper vs. rubric | The paper has no database design: no ERD, data dictionary, table relationships, stored procedures or views, which the final-defense rubric grades (LMR, DDR, SP). | High | Add a "System Design" subsection or appendix (`PAPER_REVISIONS.md` B1). |
| P5 | App. D consent; Ch. 3.1; 3.5 Phase 2 | "Your answers are stored in encrypted form" does not say how. | Medium | Closed in the system: TDE at rest and TLS in every configuration; revision A1 names the mechanism (`PAPER_REVISIONS.md` E). |
| P6 | Ch. 3.5 Phase 3 Step 4 | "The researchers export the **anonymized** records … keyed by UUID." Records keyed by UUID are **pseudonymized** (the consent statement says so correctly). | Medium | Change "anonymized" to "pseudonymized". |
| P7 | App. D consent; Ch. 2 Data Privacy | If the responses are hosted online, the hosting providers process personal data, but the consent says "only the researchers can access". RA 10173 / NPC guidelines expect disclosure of personal information processors. | Medium | Only if hosted online: add the processor sentence (`PAPER_REVISIONS.md` C1). |
| P8 | App. F Sec. 4 item 7; Ch. 3.6.9 | Top-1 agreement defines only **expert** ties (1/t). It does not say what happens when the **system's** top score is tied. | Medium | Add: "If the system's top score is shared by s pathways, the credit is (number of shared top pathways) / (s × t)." (Implemented.) |
| P9 | Ch. 3.6.6, Definition of Readiness Ranking | No rule for which pathway is "recommended" when two match scores tie, or at what precision system scores are compared (experts are compared at two decimals). | Medium | Add: "System scores are compared at six decimals; tied pathways share the average rank, and the first one in the order SD, TS, SA, DA is shown as the recommendation." |
| P10 | App. E Section 4 | "Use as many rows as you have assigned profiles (**10** to 18)". The panel table gives at least **11** (8 experts). | Low | Change to "11 to 18". |
| P11 | App. E Section 2 and Section 3 item 9 | Time estimates cover only 15 and 18 profiles; the 7- and 8-expert panels (11–13 profiles) are not covered. | Low | Add "with 11 to 13 profiles (seven or eight experts), about 55 to 104 minutes". |
| P12 | Ch. 3.5 Phase 1 Step 1 | "110 code pairs (5 postings × 22 competencies)" — a posting is coded only for its own pathway, so the 110 is 5×6 + 5×6 + 5×5 + 5×5. | Low | Reword the parenthesis. |
| P13 | Ch. 3.6.5; Ch. 3.4 | L<sub>fw</sub> values and sources are never listed, and the Job Posting Extraction Sheet has no appendix, although 3.4 says "full instruments are presented in the appendices". | Medium | Add an appendix with the Extraction Sheet and an L<sub>fw</sub> table (the system has both: CSV templates and the Weights page). |
| P14 | Ch. 3.6.4 | The bootstrap seed is not said to be recorded (the profile-selection seed is). | Low | Add "the seed is recorded". (Implemented in `bootstrap_runs.seed`.) |
| P15 | Ch. 3.6.9 | "Since ρ<sub>k</sub> can take only 11 values" holds only without ties; tied expert means produce other values. | Low | Add "when there are no ties". |
| P16 | Ch. 1 Hypotheses, Ch. 3.6.11 | Ho3 is worded as "the mean … is not significantly higher". Hypotheses are about the population mean, not about significance. | Low | Ho3: μ<sub>SUS</sub> ≤ 68; Ha3: μ<sub>SUS</sub> > 68. Same style for Ho1 (ρ median = 0) and Ho2. |
| P17 | Tables 3.1, 3.2, 3.4 | Broken header cells: "Leve l", "Cod e", "Ratin g". | Low | Widen the first column. |
| P18 | References | URLs split by spaces: Cheng (2022) "HCT-07 .pdf"; SciPy (2026a) "http s://"; SciPy (2026b) "wilco xon.html"; Heinrich-Heine (2023) "Fakultaet en"; Illowsky & Dean (2023) "https://op enstax…"; TechPoint (2024a) "wp -content". | Low | Remove the spaces; check each link opens. |
| P19 | Ch. 3.1 | "The scoring engine … does not compute weights or Consistency Ratios; these are computed once by the researchers." In the system the researchers compute them by running `sp_build_model` once, inside the database. | Low | No change needed (`PAPER_REVISIONS.md` E). |

Checked and found correct (no change needed): the power figures (d = 0.36 for N = 50; 0.53 for 30 profiles), the margins of
error (±25 points for 15; ±12 for 50 with FPC), n = 129 with the finite population correction, the binomial figures
(P(X ≥ 13) = 0.022, P(X ≥ 15) = 0.003), the 42%–75% Wilson interval, the SE of 0.09 / 0.11, the block plans for 5–8 experts,
the P03 expert means and ranks, the SUS formula and example, W = Q/60, and every in-text citation has a reference entry.

## B. The system on `main` (Next.js app)

| # | Lapse | Severity | Status in the current system (GrowTern UI + Microsoft SQL) |
|---|---|---|---|
| S1 | Pathways are Data Analytics, Software Development, **Networking, Cybersecurity**; the paper uses SD, **Technical Support, Systems Analysis**, Data. | High | Fixed: the four paper pathways and 22 competencies. |
| S2 | Input is a **200-item multiple-choice knowledge test**; the paper uses 22 self-ratings and 17 course grades. | High | Fixed: Parts III and IV exactly as Appendix D. |
| S3 | Saaty matrices are **typed in by hand**; the paper says "no person enters pairwise judgments". | High | Fixed: matrices are built from posting frequencies by `fn_pairwise_entry` (Table 3.6). |
| S4 | Weights use the **principal eigenvector**; Section 3.6.3 uses column normalisation and row averages. CR is accepted at **< 0.10** instead of **≤ 0.10**. | Medium | Fixed in `sp_compute_ahp`; `chk_mps_consistent` uses ≤ 0.10. |
| S5 | No required levels, requirement fit score, ranked gaps or learning resources. | High | Fixed: R<sub>i,p</sub>, RF<sub>p</sub>, top-3 weighted gaps, 2–3 resources per competency. |
| S6 | Ranks **12 careers** inside pathways, which the paper does not have. | Medium | Removed: the readiness ranking covers the four pathways. |
| S7 | No consent screen, no Part I, Part II or Part V (SUS + item 11), no rule that Part V comes after the results. | High | Fixed: consent with three boxes, Parts I–V, SUS blocked until results are viewed. |
| S8 | An "experts" page lets users request consultations, and shows placeholder expert profiles; in the paper experts only give blind ratings outside the system. | High | Separated: the validation experts are researcher-side records and their ratings are entered from the grading forms. GrowTern's Experts page is kept as a practitioner directory, retagged to the four paper pathways and labelled "sample profiles, outside the study"; its requests go to `consultation_requests` and are never linked to answers. |
| S9 | User types include "employee", outside the study population. | Medium | Fixed: BSIT Graduating Student / BSIT Fresh Graduate only. |
| S10 | Data are stored in a **JSON file** (`.data/growtern.json`); not Supabase/PostgreSQL, not encrypted, and lost on Vercel. | High | Fixed: Microsoft SQL with constraints, procedures and views. |
| S11 | Accounts have **no password** (name + e-mail sign-in). | High | Fixed: bcrypt password hashes; a new random session token at every sign-in, stored only as a SHA-256 hash; HttpOnly SameSite cookie; Origin check on every change (CSRF). |
| S12 | No direct-rating / equal-weight baselines, no validation workflow (profile selection, block plan, profile cards), no Ho1–Ho3 analysis, no CSV export. | High | Fixed: researcher pages `/admin/validation`, `/admin/analysis`, `/admin/export`. |
| S13 | No check of the scoring engine against a spreadsheet (Section 3.5 Step 6). | Medium | Fixed: `tests/sqlserver_scoring_engine_check.sql` (20/20). |
| S14 | The repository's homepage link (`internhub-marq1.vercel.app`) returns 404 and the deployment URL redirects to a Vercel login. | Low | Replaced by the deployment guide in `README.md`. |
| S15 | README describes the old design. | Low | New `README.md` and `docs/MAC_SETUP.md`. |

## C. Lapses found in the first PHP + Microsoft SQL version (second review)

| # | Lapse | Severity | Status |
|---|---|---|---|
| S16 | The web app signed in as `sa` and 16 page queries read tables directly, so "every read is a view" was not true and a page bug could change any table. | High | Fixed: 13 new views; the app signs in as `careerpath_app`, a member of `careerpath_app_role` (EXECUTE procedures, SELECT views, no table rights). `tests/permission-check.mjs` (formerly `permission_check.php`) proves table reads and writes are refused. |
| S17 | The local database was not encrypted at rest, and local connections were unencrypted (`DB_ENCRYPT=no`), so "stored in encrypted form" was false on the Mac. | High | Fixed: Transparent Data Encryption on every install (service-managed on the Azure SQL engine; AES-256 certificate created and backed up by the installer on SQL Server 2022); TLS on every connection. |
| S18 | SQL Server 2022 under Rosetta was the only way to run Microsoft SQL on the M2, which Microsoft does not support and which crashes with some image versions. | High | Both engines are supported. On the researchers' M2 the Azure SQL Database container did not become healthy and SQL Server 2022 through Rosetta worked, so `setup-mac.sh` now uses SQL Server 2022 by default and `--azure-sql` selects the ARM64 container. |
| S19 | The SA password and app settings were written in `docker-compose.yml` in the repository. | Medium | Fixed: `setup-mac.sh` writes random passwords to `.env` (ignored by git, mode 600); compose refuses to start without them; only the one-time installer receives the SA password; ports bind to 127.0.0.1. |
| S20 | Shapiro-Wilk (normality check for Ho3) and the 95% CI of ICC(1,k) had to be computed outside the system. | Medium | Fixed: `vw_sus_normality`, `fn_shapiro_wilk_p`, `fn_f_quantile`, `vw_expert_icc` (CI). Match SciPy to four decimals (`tests/statistics_check.sql`, 11/11). The SUS summary names the test to report. |
| S21 | The data dictionary described 15 of 217 columns and no procedure, function or trigger; tables were listed in creation order. | Medium | Fixed: descriptions for every column and every routine and trigger; tables grouped by module; DDR views `vw_dd_*` feed both the Database page and `docs/DDR.md`/`DDR.pdf`. |
| S22 | The rubric items (constraints, relationships, ERD, data dictionary, procedure source) could be shown only from a SQL client. | Medium | Fixed: researcher page *Database* with tabs for each rubric criterion, ERD images and source code. |
| S23 | Nothing stopped data collection before Phase 1 was complete (sample postings, draft L<sub>fw</sub>, unverified links). | Medium | Fixed: readiness checklist `vw_collection_readiness` on the researcher dashboard. |
| S24 | Leftover PostgreSQL text: the Analysis page said "computed inside PostgreSQL"; two code paths had to be maintained. | Low | Fixed: one engine (Microsoft SQL). The PostgreSQL build is kept at git tag `dual-engine-postgresql`. |
| S25 | The Docker image and compose flow had never been built or run. | Medium | Fixed: the image was built and the installer + app flow run against the real Azure SQL Database container and SQL Server 2022 images (x86-64). Found and fixed one bug: on the Azure SQL engine `DB_ID()` cannot see other databases, so a restart tried to create the database again. |
| S26 | Vercel deployments of the PHP branch failed: the Vercel project builds Next.js; Vercel cannot run SQL Server or Docker Compose; its PHP runtime has no SQL Server driver; file-based PHP sessions break across Vercel's short-lived copies. The production address still served the old Next.js app. | High | Fixed by S27: the system is Next.js again, which Vercel builds natively. Database on the Azure SQL free offer, sessions in the database (`web_sessions`, `sp_session_*`), retry while a paused database wakes up, `setup-online.sh`, functions in Singapore next to the database (`vercel.json`). Real Azure/Vercel accounts not tested. |

## D. Third review: PHP pages replaced by GrowTern's Next.js UI

| # | Lapse | Severity | Status |
|---|---|---|---|
| S27 | The PHP pages worked but looked unfinished next to GrowTern, and the paper names a Next.js front end. | High | Fixed: GrowTern (`main`) is the UI again. Only the parts the paper covers were replaced (assessment, results, career path, dashboard, accounts, researcher pages); free resources, categories, role comparison, theme and the practitioner directory are kept. The database, procedures, views and tests are the same as in the PHP version, so S1–S7, S9–S13 and S16–S25 stay fixed. |
| S28 | Bundling the `mssql` driver into the Next.js server broke parameter binding (`r.type.validate is not a function`). | High | Fixed: `serverExternalPackages: ["mssql", "tedious"]` in `next.config.ts`; the smoke test covers every procedure call the pages make. |
| S29 | GrowTern's profile form asked for school and city, and offered the user type "employee"; the consent's list of data collected has neither. | Medium | Fixed: the profile shows the respondent status from Part I only; no school or city is stored. |
| S30 | GrowTern's printable report `/reports/[id]` opened for anyone with the link. | Medium | Fixed: only the owner of the result can open it. |

## E. What still needs the researchers or a test on the Mac

1. **Real job postings** (High). The workbook could not be read; import the coded postings with `docs/templates/*.csv`,
   rebuild the model, then run `EXEC careerpath.sp_purge_demo_data;`. The dashboard checklist turns green item by item.
2. **L<sub>fw</sub> values** (High). Two researchers assign the 22 framework levels; the drafts are all 3.
3. **Learning resources** (Medium). Open each of the 52 links and record the date (Resources page).
4. **Run on the M2** (Medium). The PHP version ran on the researchers' M2 with SQL Server 2022. The Next.js version
   was built and tested here on x86-64 (both engines, Docker image, installer, smoke test); start it once on the
   presentation Mac (`docs/MAC_SETUP.md`).
5. **Online deployment** (Medium, only for online data collection). Azure SQL + Vercel are scripted
   (`setup-online.sh`) but not deployed (no cloud accounts here).
6. Apply the paper revisions in `docs/PAPER_REVISIONS.md`.
