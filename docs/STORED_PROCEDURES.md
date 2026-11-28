# Stored Procedures, Functions, Views and Triggers — Explanation

Microsoft SQL (T-SQL), schema `careerpath`, scripts in `database/sqlserver/`. The same scripts run on the Azure SQL
Database container, SQL Server 2022 (the default on a Mac M2), and Azure SQL Database in the cloud (the online copy).

* **Stored procedure** (`EXEC careerpath.sp_name ...`): performs an action and writes data. Every write the web app
  makes goes through a procedure, so the rules of Chapter 3 hold even if someone works in a SQL client.
* **Function** (`SELECT careerpath.fn_name(...)`): computes and returns a value (scalar function) or a table (inline
  table-valued function). Functions never write data.
* **View**: a stored SELECT. Every page of the web app reads from views.
* **Trigger**: a rule that runs automatically after INSERT/UPDATE/DELETE on a table.

**How the parts work together.** The web app signs in as `careerpath_app`, a member of `careerpath_app_role`
(`10_security.sql`). That role may only EXECUTE the procedures and SELECT the views; it has no right to read or change
any table. The procedures and views still reach the tables through *ownership chaining* (they have the same owner as
the tables and use no dynamic SQL), so a bug or an injection attempt in a page cannot bypass the rules written in the
procedures. `tests/permission-check.mjs` proves it.

**Common pattern of every procedure.**

```sql
CREATE PROCEDURE careerpath.sp_example @input INT, @p_new_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON;     -- no "rows affected" messages
    SET XACT_ABORT ON;  -- any error rolls back everything the procedure did
    IF <rule is broken> THROW 500xx, 'Message shown to the user.', 1;   -- validation first
    ... INSERT / UPDATE / MERGE ...
    EXEC careerpath.sp_audit 'table', 'INSERT', @key;                   -- audit trail
    IF @silent = 0 SELECT @p_new_id AS p_new_id;                        -- key returned to the web app
END;
```

The helper `call('sp_name', [...])` in `src/lib/sql.ts` (Next.js server code, package `mssql`) runs
`EXEC careerpath.sp_name @p0, @p1, ...` with bound parameters, so user input never becomes part of the SQL text. A
THROW with a number of 50000 or more (or a constraint violation, errors 547, 2601, 2627) is shown to the user as the
page's error message; any other error is logged on the server and the user sees a generic message.

**Show any of them during the defense** (VS Code mssql extension, DBeaver, or the system's *Database → Stored
procedures* tab, which shows the same source):

```sql
EXEC sp_helptext 'careerpath.sp_submit_assessment';
SELECT OBJECT_DEFINITION(OBJECT_ID('careerpath.sp_submit_assessment'));
SELECT routine_name, routine_type, parameters, description FROM careerpath.vw_dd_routines ORDER BY routine_type, routine_name;
```

Parameters are written below without the `@`. JSON parameters are `NVARCHAR(MAX)` read with `OPENJSON`. The full,
generated parameter list of every routine is in section H.

---

## A. Phase 1 — job postings, weights and required levels

### sp_add_posting
| | |
|---|---|
| Purpose | Save one job posting from the Job Posting Extraction Sheet (Section 3.4, instrument 4). |
| Parameters | `ref, pathway_code, portal, title, title_keyword, entry_rule, employer, city, access_date, posting_date, saved_file, is_bpo, is_sample, OUTPUT posting_id` |
| Steps | 1) Looks up the pathway by code (`SD`, `TS`, `SA`, `DA`) and fails if unknown. 2) Finds the portal or adds it. 3) Inserts the posting. 4) Creates a code-0 row for every competency of the pathway for the primary coder, so an uncoded competency counts as "not listed". 5) Writes an audit row. |
| Rules enforced by the table | Rule 3 (no senior/lead/manager… in the title) `chk_job_postings_title`; rule 4 (one posting per employer and title) filtered unique index `uq_job_postings_duplicate`; rule 6 (BPO only in Technical Support) `chk_job_postings_bpo`; posting date not after access date. |
| Example | `EXEC careerpath.sp_add_posting 'SD-001', 'SD', 'JobStreet', 'Junior Web Developer', 'web developer', 'fresh_graduate', 'Acme', 'Quezon City', '2026-08-03', NULL, 'postings/SD-001.pdf', 0, 0;` |

### sp_code_posting
| | |
|---|---|
| Purpose | Record one coder's 2/1/0 codes and stated levels for one posting (Section 3.5 Step 1). |
| Parameters | `posting_id, coder_id, codes NVARCHAR(MAX)` (JSON) — e.g. `{"SD1":{"code":2,"level":3,"phrase":"working knowledge"}}` |
| Steps | Reads the JSON with `OPENJSON` into a table variable; rejects a competency that is not in the posting's pathway (also trigger `tg_posting_codes_pathway`); upserts every row with one `MERGE`. A code of 0 always stores a NULL level. |
| Why | Using the same procedure for both coders makes the second-coder sample directly comparable in `vw_coder_agreement`. |

### sp_exclude_posting
Marks a posting as excluded with a required reason. The row stays for the audit trail; `chk_job_postings_reason` makes the
reason mandatory.

### sp_set_framework_level
Stores L<sub>fw</sub> (2–4) and its source (O*NET / SFIA / NICE) for a competency (Section 3.6.5 step 3). Refused once the
model is locked.

### sp_build_model  ★ core of Phase 1
| | |
|---|---|
| Purpose | Turn the coded postings into the stored weights and required levels (Sections 3.6.1 to 3.6.7). |
| Parameters | `notes, activate DEFAULT 1, OUTPUT model_id` |
| Steps per pathway | 1) Reads F(i), the number of postings listing i, the share s<sub>i</sub> and L<sub>post</sub> from `vw_posting_frequency` (primary coder, included postings). 2) Runs the AHP arithmetic `sp_compute_ahp`, which builds the matrix with the Table 3.6 rule and returns the weights, λmax, CI and CR. 3) Stores λmax, CI, CR and whether CR ≤ 0.10 in `model_pathway_stats`. 4) Stores every matrix cell a<sub>ij</sub> and its ratio in `model_matrix_cells`. 5) Computes the direct-rating weights r<sub>i</sub> = 1 + 4s<sub>i</sub>, normalised, and the equal weights 1/m. 6) Computes R<sub>i,p</sub> with `fn_required_level(L_post, L_fw, n_listing)`. 7) Activates the model (optional). |
| Rules | Refuses to run once any model is locked (data collection started). Matrix entries are never adjusted to pass the CR check; a failing matrix is stored and shown as a finding (Section 3.6.4). |
| Example | `DECLARE @m INT; EXEC careerpath.sp_build_model 'Final postings, Aug 2026', 1, @m OUTPUT;` |

### sp_compute_ahp
| | |
|---|---|
| Purpose | The AHP arithmetic of Sections 3.6.2 to 3.6.4, written as set-based T-SQL and shared by `sp_build_model` and `sp_run_bootstrap`. |
| Input / output | The caller creates temp tables: input `#ahp_f(grp, pathway_id, competency_id, seq, f)`; outputs `#ahp_cells` (every a<sub>ij</sub> and ratio), `#ahp_w` (weights), `#ahp_stats` (n, λmax, CI, CR). |
| Steps | 1) Self-joins `#ahp_f` to form every pair (i, j) and computes r<sub>ij</sub> = (F(i)+1)/(F(j)+1) rounded to two decimals; looks up the Saaty value in `saaty_scale` (Table 3.6), using 1/Saaty(1/r) when r < 1. 2) Divides each cell by its column sum and averages each row (the weights). 3) λmax = mean of (A·w)<sub>i</sub>/w<sub>i</sub>; CI = (λmax − n)/(n − 1); CR = CI/RI from `random_index`. |
| Why a procedure | T-SQL functions cannot read or write temp tables, and one set-based pass over `grp` computes 1,000 bootstrap matrices far faster than a loop. |
| Check | `tests/sqlserver_scoring_engine_check.sql` T13b: for F = 50, 40, 30, 20, 10, 5 the weights are 0.32485, 0.29536, 0.18367, 0.11243, 0.05585, 0.02784 and CR = 0.02158, the same as a hand calculation. |

### sp_activate_model / sp_lock_model
`sp_activate_model` makes one model the one the scoring engine reads (the filtered unique index `uq_model_versions_active`
allows only one active model). `sp_lock_model` stamps `locked_at`; it is called automatically by `sp_submit_assessment` at the
first submission, which satisfies "all weights and required levels are stored before any graduate data are collected and are
not changed afterward". The triggers `tg_model_*_locked` block any later change.

### sp_run_bootstrap
| | |
|---|---|
| Purpose | Weight stability (Section 3.6.4). |
| Parameters | `model_id, resamples DEFAULT 1000, seed (integer, stored), OUTPUT run_id` |
| Steps | 1) Every random draw comes from `fn_seeded_unit(seed, key)` (SHA-256 of the seed and a key), so the same seed always gives the same resamples. 2) For each pathway and each resample, draws N<sub>p</sub> postings with replacement, recomputes F(i) and the AHP weights with the same fixed rules. All 1,000 resamples go through `sp_compute_ahp` in one set-based pass (the `grp` column holds the resample number), with no loop. 3) Stores the 2.5th and 97.5th percentiles of each weight, the % of resamples that keep the same top-weighted competency, and, when validation profiles exist, the % of resamples in which each profile keeps the same top pathway. |
| Note | Descriptive only; the system always uses the full-sample weights. |

### sp_verify_resource
Records the date a learning resource was checked, or retires it (Section 3.5 Step 4). Refused during data collection because
the list is fixed.

---

## B. Phase 2 — respondents (Questionnaire A)

### sp_register_account / sp_record_login
`sp_register_account(email, display_name, password_hash, role, OUTPUT account_id)` lower-cases the e-mail, rejects duplicates and inserts
the account. The password is hashed by the web app with bcrypt (`bcryptjs`, cost 10, in `src/lib/account.ts`); the database never
sees the plain password.
`sp_record_login` stamps the last sign-in.

### sp_give_consent
`(account_id, eligible, participate, expert_review, OUTPUT uuid)`. Refuses unless both required boxes are checked
(also enforced by `chk_respondents_consent`). Creates the respondent with a random UUID (`DEFAULT NEWID()`), which is
the only key used by every answer table (pseudonymization). Calling it again only updates the optional expert-review consent.

### sp_assert_editable
Guard called by every save procedure: the respondent must exist and must not have submitted Part IV yet.

### sp_save_demographics (Part I)
Saves status, graduation month and year, and the optional job pathway. The job pathway is cleared for BSIT Graduating
Students (also `chk_respondents_job_grp`).

### sp_save_survey (Part II)
Replaces the checked items with the new set (comma-separated codes, e.g. `C1,C4,S2`), stores the two "Others" answers, and stamps
`part2_completed_at` (Part II may legitimately have no checked item, so completion is stored explicitly).

### sp_save_self_ratings (Part III)
Takes `{"SD1":4, …}`; refuses unless all 22 competencies are present; values outside 1–5 are rejected by `chk_sr_rating` and
the FK to `proficiency_scale`.

### sp_save_grades (Part IV)
Takes `{"1":"1.50","17":"not_yet","11":"not_passed", …}`; refuses unless the "copied from my official grade record" box is
checked and all 17 courses are answered. `chk_cg_grade_present` guarantees a grade exists exactly when the status is `graded`,
and the FK to `grade_conversion` allows only the nine PUP grades.

### sp_submit_assessment  ★ the scoring engine (Section 3.6.6)
| | |
|---|---|
| Purpose | Compute and store a respondent's results when Part IV is submitted. |
| Parameters | `uuid, OUTPUT assessment_id` |
| Steps | 1) Requires an active model and complete Parts I–IV. 2) Locks the model (first submission). 3) Calls `fn_competency_scores` five times: FULL (C = (A+G)/2, or A when no passed mapped course), SELF (A only), GRADE (G first), and the 30% / 70% grade-weight checks. 4) Picks the recommended pathway: highest AHP match score, ties broken by pathway order. 5) Inserts the assessment and flags a straight-line response (same rating on all 22 items). 6) Stores A, G, C, R, deficit = max(0, R − C) and weighted gap = w × deficit for every competency. 7) Stores S<sub>p</sub> = Σ w·C for AHP, DR, EW and the four variants, and RF<sub>p</sub> = 100 × Σ w·min(C/R, 1) for AHP. |
| Why in the database | The same rules run for the web app, the demo data and the test script, and the stored results cannot drift from the formulas. |
| Check | `tests/sqlserver_scoring_engine_check.sql` (20 checks) runs 10+ test profiles (all-1, all-5, missing grades, ties, the paper's P03 sample) through the real procedures and compares the results with hand calculations to three decimals. |

### sp_mark_results_viewed / sp_save_sus (Part V)
`sp_mark_results_viewed` stamps `results_viewed_at` when the results page opens. `sp_save_sus` refuses until that stamp exists
("answer Part V only after you have viewed your results") and requires all 11 items.

### sp_withdraw_respondent
Right to withdraw (RA 10173). Deletes the respondent row; every answer, score, SUS response and profile card is removed through
`ON DELETE CASCADE` foreign keys.

---

## C. Phase 3 — validation (Questionnaires B and C)

### sp_register_expert
Applies the Questionnaire B screening: BSIT degree, at least 3 years of experience, no conflict of interest, signed consent and
confidentiality undertaking. The same conditions are a table CHECK (`chk_experts_eligible`).

### sp_select_validation_profiles  ★
| | |
|---|---|
| Purpose | Questionnaire C, Section 1. |
| Parameters | `seed, panel_size (5–8), use_demo, OUTPUT selection_id` |
| Steps | 1) Counts the eligible pool per group (`vw_validation_pool`: expert-review consent and complete Parts I–V). 2) Stops with "Recruitment continues" if a group has fewer than 10 or the total is below 30 — gaps are never filled with invented profiles. 3) Takes about 15 per group; if one group has 10–14, all are used and the rest come from the other group. 4) Orders each group by the seeded random number of each UUID and picks within each group, so the same seed and pool give the same selection. 5) Assigns P01–P30 in random order and redraws until every block mixes both groups; the number of draws is stored. 6) Builds the block plan. |
| Refuses | If any expert rating already exists. |

### sp_build_block_plan
Splits P01–P30 into blocks using the Questionnaire C table (`fn_block_sizes`: 5 → 6×6; 6 → 6×5; 7 → 5,4,4,5,4,4,4;
8 → 3,4,4,4,3,4,4,4) and gives expert *e* blocks *e*, *e*+1, *e*+2 (cyclic). Used again after dropouts to rebuild the plan for
the remaining panel; ratings already returned are kept.

### sp_record_expert_rating
One grading row (four ratings, 1–5). Refuses if the expert is not active or not assigned to the profile's block.

### sp_replace_expert
Registers the replacement (self-referencing FK `replaces_expert`), marks the old expert withdrawn and moves the block
assignments, so the replacement rates the same profiles.

### sp_purge_study_data
End-of-study deletion ("kept until the study is completed, then deleted"). Requires the confirmation text
`DELETE ALL STUDY DATA`.

### Demo procedures (`90_demo_data.sql`, optional)
`sp_seed_sample_postings`, `sp_seed_demo_respondents`, `sp_seed_demo_validation` create clearly flagged sample data for the
defense; `sp_purge_demo_data` removes all of it before real data collection.

---

### Web sessions: sp_session_read, sp_session_write, sp_session_destroy, sp_session_gc
`src/lib/account.ts` keeps sign-in sessions in the table `web_sessions`, so the app works on hosts that run several
short-lived copies of it (Vercel functions). The cookie `growtern_session` holds 32 random bytes. Each procedure
receives the session cookie and stores or compares only `HASHBYTES('SHA2_256', cookie)`, so a copy of the table
cannot be used to take over a session. `sp_session_write` upserts with `MERGE … WITH (HOLDLOCK)` and extends
`expires_at` by the given lifetime (the app uses 7 days; CHECK 1 minute to 7 days); `sp_session_read` ignores
expired rows; `sp_session_gc` deletes them (run on about 1 sign-out in 10). A cookie the server did not create finds no
row, so it signs nobody in. `sp_purge_study_data` also clears the table.

### sp_request_consultation (outside the study)
`sp_request_consultation(account_id, expert_ref, pathway_code, preferred_mode, message, OUTPUT request_id)` stores a
consultation request from the Experts page (GrowTern feature kept; the practitioners are sample profiles and are not
part of the study's data). It checks the pathway code and the account, allows at most five requests per account in 24
hours (THROW 50043), inserts the row and writes an audit entry. The table's CHECK constraints limit the mode to
Online or In-person and the message to 10-2000 characters. The dashboard reads the user's own requests from
`vw_my_consultation_requests`. Deleting the account deletes its requests (ON DELETE CASCADE).

---

## D. Functions

| Function | Kind | Returns | Section |
|---|---|---|---|
| `fn_saaty_value(ratio)` | scalar | Saaty value from Table 3.6 | 3.6.2 |
| `fn_pairwise_entry(F_i, F_j)` | scalar | a<sub>ij</sub>: Saaty(r) if r ≥ 1, else 1/Saaty(1/r) | 3.6.2 |
| `fn_required_level(L_post, L_fw, n)` | scalar | R<sub>i,p</sub>, L<sub>fw</sub> alone when fewer than 5 postings state a level, bounded 2–4 | 3.6.5 |
| `fn_competency_scores(uuid, variant, grade_weight)` | inline table-valued | A, G, C per competency | 3.6.6 |
| `fn_sus_score(uuid)` | scalar | SUS 0–100 | 3.6.11 |
| `fn_block_sizes(panel)` | inline table-valued | block sizes for 5–8 experts | Q-C §5 |
| `fn_numbers(n)` | inline table-valued | the numbers 1..n | — |
| `fn_seeded_unit(seed, key)` | scalar | reproducible random number in [0, 1) | 3.6.4, Q-C §1 |
| `fn_normal_cdf`, `fn_normal_quantile` | scalar | normal distribution and its inverse | 3.6.9, 3.6.11 |
| `fn_t_cdf`, `fn_t_quantile` | scalar | t distribution (p-values, 95% CIs) | 3.6.11 |
| `fn_f_cdf`, `fn_f_quantile` | scalar | F distribution (95% CI of ICC(1,k)) | 3.6.8 |
| `fn_shapiro_wilk_p(W, n)` | scalar | p-value of the Shapiro-Wilk test (Royston, AS R94) | 3.6.11 |
| `fn_incomplete_beta`, `fn_lgamma` | scalar | helpers for the t and F distributions | — |
| `fn_active_model()` | scalar | id of the active model | — |
| `fn_dd_property(object, column, name)` | scalar | a description stored as an extended property (data dictionary) | — |

T-SQL has no arrays, so ranks, Spearman ρ and the Wilcoxon–Pratt test are computed inside views with window functions
(`RANK() OVER (...)` plus half the tie count gives the average rank): `vw_expert_ranks` ranks the expert means of each
profile, `vw_method_rho` computes ρ per profile and method from `vw_rank_pairs`, and `vw_wilcoxon` computes W+, W−,
the tie-corrected variance, z, p and r = Z/√N for every series. `vw_sus_normality` computes the Shapiro-Wilk W with
Royston's coefficients.

**Checked against SciPy 1.17:** the one-sample t-test for Ho3 (t = 2.2323, p = 0.0147), the tie-corrected Friedman
test for Ho2 (Q = 1.6, p = 0.4493), the Wilcoxon–Pratt test for Ho1 (p ≈ 1.5 × 10⁻⁶), the AHP-vs-DR Wilcoxon test
(p = 0.1574), Shapiro-Wilk on the demo SUS scores (pooled W = 0.9845, p = 0.6431) and on 11 fixed samples with n = 3 to
25 (`tests/statistics_check.sql`, 11/11), and the 95% CI of ICC(1,k) for the four pathways (e.g. SD 0.7677,
CI 0.5761–0.8814), all equal to four decimals. The demo respondents change on each install because UUIDs are random,
so the numbers you see will differ.

## E. Key views (full list in DDR.md)

| View | Used for |
|---|---|
| `vw_posting_frequency` | F(i), shares and L<sub>post</sub> that feed `sp_build_model` |
| `vw_coder_agreement` | Cohen's kappa ≥ 0.61 check |
| `vw_model_consistency`, `vw_model_matrix`, `vw_active_model_weights` | Weights, matrices and CR shown on the Weights page |
| `vw_readiness_ranking`, `vw_top_gaps`, `vw_gap_resources` | The respondent's results page |
| `vw_survey_frequency` | Problems 1 and 2 |
| `vw_profile_agreement`, `vw_accuracy_summary` | Problem 3, Ho1 and the pass marks |
| `vw_friedman`, `vw_posthoc_wilcoxon` | Ho2 |
| `vw_sus_normality`, `vw_sus_summary`, `vw_item11_summary` | Problem 4, Shapiro-Wilk, Ho3 and Problem 4.2 |
| `vw_collection_readiness` | Phase 1 checklist on the researcher dashboard |
| `vw_account_session`, `vw_respondent_record`, `vw_my_*` | What the pages read for the signed-in user (no table access) |
| `vw_dd_tables`, `vw_dd_columns`, `vw_dd_constraints`, `vw_dd_relationships`, `vw_dd_routines`, `vw_dd_views`, `vw_dd_triggers`, `vw_dd_source`, `vw_dd_summary` | The data dictionary (DDR) and ERD source, read from the catalog |
| `vw_security_status` | Encryption at rest and the web app's permissions |
| `vw_profile_card_grades`, `vw_profile_card_ratings` | Profile cards for the experts (code, status, grades, ratings only) |

## F. Triggers

| Trigger | Rule |
|---|---|
| `tg_posting_codes_pathway` | A posting can be coded only for competencies of its own pathway. |
| `tg_model_weights_locked`, `tg_model_matrix_locked`, `tg_model_stats_locked` | A locked model can never change. |
| `tg_self_ratings_frozen`, `tg_course_grades_frozen` | Answers are frozen after Part IV is submitted. |
| `tg_expert_ratings_audit` | Changes to expert ratings are written to `audit_log`. |

## G. Security objects

| Object | What it does |
|---|---|
| `careerpath_app_role` (`10_security.sql`) | GRANT EXECUTE and VIEW DEFINITION on schema `careerpath`; GRANT SELECT on every view and table-valued function; DENY INSERT, UPDATE, DELETE on the schema. |
| `careerpath_app` (created by `scripts/db-install.mjs`) | The web app's database user; member of the role. A contained user on the Azure SQL engine, a login + user on SQL Server 2022. |
| Transparent Data Encryption | On the Azure SQL engine: on by default (service-managed). On SQL Server 2022: the installer creates a database master key and the certificate `careerpath_tde_cert` in `master`, backs the certificate up with `TDE_BACKUP_PASSWORD`, creates an AES-256 database encryption key and runs `ALTER DATABASE … SET ENCRYPTION ON`. |
| TLS | The app connects with `encrypt: true` (`DB_ENCRYPT=yes`, the default in `src/lib/sql.ts`); online it also checks the server certificate (`DB_TRUST_CERT=no`). An administrator sees `encrypt_option = TRUE` in `sys.dm_exec_connections`. |

## H. Parameters of every procedure and function (generated from the catalog)

| Name | Type | Parameters |
|---|---|---|
| `sp_activate_model` | stored procedure | `@model_id int` |
| `sp_add_posting` | stored procedure | `@ref varchar, @pathway_code char, @portal varchar, @title varchar, @title_keyword varchar, @entry_rule varchar, @employer varchar, @city varchar, @access_date date, @posting_date date, @saved_file varchar, @is_bpo bit, @is_sample bit, @p_posting_id int OUTPUT, @silent bit` |
| `sp_assert_editable` | stored procedure | `@uuid uniqueidentifier` |
| `sp_audit` | stored procedure | `@table varchar, @action varchar, @key varchar` |
| `sp_build_block_plan` | stored procedure | `@panel_size int` |
| `sp_build_model` | stored procedure | `@notes varchar, @activate bit, @p_model_id int OUTPUT, @silent bit` |
| `sp_code_posting` | stored procedure | `@posting_id int, @coder_id smallint, @codes nvarchar` |
| `sp_compute_ahp` | stored procedure | `—` |
| `sp_exclude_posting` | stored procedure | `@posting_id int, @reason varchar` |
| `sp_give_consent` | stored procedure | `@account_id int, @eligible bit, @participate bit, @expert_review bit, @p_uuid uniqueidentifier OUTPUT, @silent bit` |
| `sp_lock_model` | stored procedure | `—` |
| `sp_mark_results_viewed` | stored procedure | `@uuid uniqueidentifier` |
| `sp_purge_study_data` | stored procedure | `@confirm varchar` |
| `sp_record_expert_rating` | stored procedure | `@profile char, @expert varchar, @sd smallint, @ts smallint, @sa smallint, @da smallint` |
| `sp_record_login` | stored procedure | `@account_id int` |
| `sp_register_account` | stored procedure | `@email varchar, @display_name varchar, @password_hash varchar, @role varchar, @p_account_id int OUTPUT, @silent bit` |
| `sp_register_expert` | stored procedure | `@code varchar, @has_bsit bit, @experience_band varchar, @pathway_code char, @job_title varchar, @has_conflict bit, @consent bit, @confidentiality bit, @replaces varchar` |
| `sp_replace_expert` | stored procedure | `@old varchar, @new varchar, @has_bsit bit, @experience_band varchar, @pathway_code char, @job_title varchar, @has_conflict bit, @consent bit, @confidentiality bit` |
| `sp_request_consultation` | stored procedure | `@account_id int, @expert_ref varchar, @pathway_code char, @preferred_mode varchar, @message nvarchar, @p_request_id int OUTPUT, @silent bit` |
| `sp_run_bootstrap` | stored procedure | `@model_id int, @resamples int, @seed int, @p_run_id int OUTPUT, @silent bit` |
| `sp_save_demographics` | stored procedure | `@uuid uniqueidentifier, @status varchar, @grad_month smallint, @grad_year smallint, @job_pathway varchar` |
| `sp_save_grades` | stored procedure | `@uuid uniqueidentifier, @grades nvarchar, @confirmed bit` |
| `sp_save_self_ratings` | stored procedure | `@uuid uniqueidentifier, @ratings nvarchar` |
| `sp_save_survey` | stored procedure | `@uuid uniqueidentifier, @items varchar, @other_challenge varchar, @other_strategy varchar` |
| `sp_save_sus` | stored procedure | `@uuid uniqueidentifier, @responses nvarchar` |
| `sp_select_validation_profiles` | stored procedure | `@seed int, @panel_size int, @use_demo bit, @p_selection_id int OUTPUT, @silent bit` |
| `sp_session_destroy` | stored procedure | `@session_id varchar` |
| `sp_session_gc` | stored procedure | `—` |
| `sp_session_read` | stored procedure | `@session_id varchar` |
| `sp_session_write` | stored procedure | `@session_id varchar, @session_data nvarchar, @lifetime_seconds int` |
| `sp_set_framework_level` | stored procedure | `@code char, @level smallint, @source varchar` |
| `sp_submit_assessment` | stored procedure | `@uuid uniqueidentifier, @p_assessment_id int OUTPUT, @silent bit` |
| `sp_verify_resource` | stored procedure | `@resource_id int, @checked_on date, @active bit` |
| `sp_withdraw_respondent` | stored procedure | `@uuid uniqueidentifier` |
| `sp_purge_demo_data` | stored procedure | `—` |
| `sp_seed_demo_respondents` | stored procedure | `@n int, @seed int` |
| `sp_seed_demo_validation` | stored procedure | `@seed int` |
| `sp_seed_sample_postings` | stored procedure | `@per_pathway int, @seed int` |
| `fn_active_model` | scalar function | `—` |
| `fn_dd_property` | scalar function | `@major_id int, @minor_id int, @name sysname` |
| `fn_f_cdf` | scalar function | `@x float, @d1 float, @d2 float` |
| `fn_f_quantile` | scalar function | `@prob float, @d1 float, @d2 float` |
| `fn_incomplete_beta` | scalar function | `@px float, @pa float, @pb float` |
| `fn_lgamma` | scalar function | `@x float` |
| `fn_normal_cdf` | scalar function | `@z float` |
| `fn_normal_quantile` | scalar function | `@p float` |
| `fn_pairwise_entry` | scalar function | `@fi int, @fj int` |
| `fn_required_level` | scalar function | `@l_post smallint, @l_fw smallint, @n_listing int` |
| `fn_saaty_value` | scalar function | `@ratio decimal` |
| `fn_seeded_unit` | scalar function | `@seed int, @key varchar` |
| `fn_shapiro_wilk_p` | scalar function | `@w float, @n int` |
| `fn_sus_score` | scalar function | `@uuid uniqueidentifier` |
| `fn_t_cdf` | scalar function | `@t float, @df float` |
| `fn_t_quantile` | scalar function | `@prob float, @df float` |
| `fn_block_sizes` | inline table-valued function | `@panel_size int` |
| `fn_competency_scores` | inline table-valued function | `@uuid uniqueidentifier, @variant varchar, @grade_weight float` |
| `fn_numbers` | inline table-valued function | `@n int` |
