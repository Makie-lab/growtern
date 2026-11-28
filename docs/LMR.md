# Logical Model Report (LMR)

Database `careerpath`, schema `careerpath`, Microsoft SQL (T-SQL): SQL Server 2022 on the
presentation Mac (or the Azure SQL Database container), and Azure SQL Database for the online copy. The web app is
GrowTern's Next.js UI. Physical details of every
column and constraint are in the Data Dictionary Report ([DDR.md](DDR.md), `DDR.pdf`). The diagrams and counts below
are generated from the live database (`node scripts/generate-ddr.mjs`, then `python3 tools/make_erd.py --render`), and the
same diagrams are shown in the system under *Research → Database → Relationships & ERD (LMR)*.

| Object | Count |
|---|---|
| Tables (third normal form) | 42 |
| Primary keys | 42 |
| Foreign keys (relationships) | 55: 51 one-to-many, 3 one-to-one, 1 recursive |
| UNIQUE constraints + filtered unique indexes | 16 + 2 |
| CHECK constraints | 74 |
| DEFAULT constraints | 44 |

## 1. Entity-relationship diagrams

Crow's-foot notation: `||` exactly one, `|o` zero or one (optional parent), `o|` zero or one, `o{` zero or more.
Each line is labelled with the foreign-key column(s) of the child table. In the module diagrams, tables of other
modules appear as plain boxes.

### 1.1 Overview (all 42 tables)
![Overview ERD](erd/erd_overview.png)

### 1.2 Reference data (fixed before data collection)
![Reference data ERD](erd/erd_reference.png)

### 1.3 Phase 1: job postings and the weight model
![Phase 1 ERD](erd/erd_phase1.png)

### 1.4 Phase 2: respondents (Questionnaire A)
![Phase 2 ERD](erd/erd_phase2.png)

### 1.5 Phase 3: validation (Questionnaires B and C)
![Phase 3 ERD](erd/erd_phase3.png)

The Mermaid sources are in `docs/erd/*.mmd`; they open in VS Code (Markdown preview) or https://mermaid.live.

## 2. Relational schema (logical)

Primary keys are <u>underlined</u> in the text form as `PK(...)`; foreign keys as `→ table`.

**Reference data (fixed before data collection)**

| Relation | Attributes |
|---|---|
| pathways | PK(pathway_id), code UQ, name UQ, description, display_order UQ, min_postings, target_postings |
| proficiency_scale | PK(level), meaning, sfia_level, posting_phrases |
| competencies | PK(competency_id), code UQ, pathway_id → pathways, seq, name, framework_level, framework_source; UQ(pathway_id, seq) |
| competency_level_descriptions | PK(competency_id → competencies, level → proficiency_scale), description |
| courses | PK(course_id), course_no UQ, course_code, title, is_elective |
| course_competency_map | PK(course_id → courses, competency_id → competencies) |
| grade_conversion | PK(pup_grade), converted_score, description |
| saaty_scale | PK(saaty_value), ratio_min UQ, ratio_max, meaning |
| random_index | PK(n), ri |
| survey_items | PK(item_code), item_type, seq, statement, short_form, source; UQ(item_type, seq) |
| sus_items | PK(item_no), statement, is_sus |

**Phase 1: job postings and the derived model**

| Relation | Attributes |
|---|---|
| job_portals | PK(portal_id), name UQ |
| coders | PK(coder_id), name UQ, coder_role |
| job_postings | PK(posting_id), posting_ref UQ, pathway_id → pathways, portal_id → job_portals, title, title_keyword, entry_rule, employer_name, city, access_date, posting_date, saved_file, is_bpo, is_sample, status, exclusion_reason, created_at; filtered UQ(pathway_id, employer, title) where included |
| posting_codes | PK(posting_id → job_postings, competency_id → competencies, coder_id → coders), code, stated_phrase, stated_level |
| posting_extra_skills | PK(posting_id → job_postings, skill_name) |
| model_versions | PK(model_id), created_at, notes, uses_sample_data, is_active, locked_at; filtered UQ(is_active) where active |
| model_pathway_stats | PK(model_id → model_versions, pathway_id → pathways), n_postings, lambda_max, consistency_index, consistency_ratio, is_consistent |
| model_weights | PK(model_id → model_versions, competency_id → competencies), f_score, n_listing, share, ahp_weight, dr_weight, ew_weight, l_post, l_fw, required_level |
| model_matrix_cells | PK(model_id → model_versions, row_competency → competencies, col_competency → competencies), ratio, saaty_value |
| bootstrap_runs | PK(run_id), model_id → model_versions, resamples, seed, run_at |
| bootstrap_weights | PK(run_id → bootstrap_runs, competency_id → competencies), ci_low, ci_high |
| bootstrap_pathway_stability | PK(run_id → bootstrap_runs, pathway_id → pathways), top_competency_id → competencies, top_keep_pct |
| bootstrap_profile_stability | PK(run_id → bootstrap_runs, respondent_uuid → respondents), keep_pct |
| learning_resources | PK(resource_id), competency_id → competencies, title, provider, url, resource_type, is_free, checked_on, is_active; UQ(competency_id, url) |

**Phase 2: respondents (Questionnaire A)**

| Relation | Attributes |
|---|---|
| accounts | PK(account_id), email UQ, display_name, password_hash, role, created_at, last_login_at |
| respondents | PK(respondent_uuid), account_id → accounts UQ, consent_eligible, consent_participate, consent_expert_review, consented_at, respondent_status, grad_month, grad_year, current_job_pathway, part2_completed_at, other_challenge, other_strategy, grades_confirmed, is_demo |
| respondent_survey_checks | PK(respondent_uuid → respondents, item_code → survey_items) |
| self_ratings | PK(respondent_uuid → respondents, competency_id → competencies), rating → proficiency_scale |
| course_grades | PK(respondent_uuid → respondents, course_id → courses), grade_status, pup_grade → grade_conversion |
| assessments | PK(assessment_id), respondent_uuid → respondents UQ, model_id → model_versions, submitted_at, results_viewed_at, is_straightline, top_pathway_id → pathways |
| assessment_competency_scores | PK(assessment_id → assessments, competency_id → competencies), a_score, g_score, c_score, required_level, deficit, weighted_gap |
| assessment_pathway_scores | PK(assessment_id → assessments, pathway_id → pathways, method), match_score, requirement_fit |
| sus_responses | PK(respondent_uuid → respondents, item_no → sus_items), response, answered_at |

**Phase 3: validation (Questionnaires B and C)**

| Relation | Attributes |
|---|---|
| experts | PK(expert_code), has_bsit, experience_band, pathway_id → pathways, job_title, has_conflict, consent_signed, confidentiality_signed, status, replaces_expert → experts |
| validation_selections | PK(selection_id), seed, panel_size, code_draws, selected_at |
| validation_profiles | PK(profile_code), selection_id → validation_selections, respondent_uuid → respondents UQ, block_no |
| expert_block_assignments | PK(expert_code → experts, block_no) |
| expert_ratings | PK(profile_code → validation_profiles, expert_code → experts, pathway_id → pathways), rating, recorded_at |

**System (web app support, outside the paper's data)**

| Relation | Attributes |
|---|---|
| audit_log | PK(log_id), table_name, action, row_key, logged_at |
| web_sessions | PK(session_hash), session_data, created_at, last_seen_at, expires_at |
| consultation_requests | PK(request_id), account_id → accounts, expert_ref, pathway_id → pathways, preferred_mode, message, status, created_at |

## 3. Relationship types used

| Type | Example | How it is enforced |
|---|---|---|
| One-to-one | `accounts` – `respondents` | FK `respondents.account_id` + `UNIQUE (account_id)` |
| One-to-one (optional) | `respondents` – `assessments` | FK + `UNIQUE (respondent_uuid)`: one submission, duplicates are not counted |
| One-to-many | `pathways` – `competencies`, `model_versions` – `model_weights` | FK on the child |
| Many-to-many | `courses` – `competencies` (Table 3.3) | junction `course_competency_map` with a composite PK |
| Many-to-many with attributes | postings × competencies × coders | `posting_codes` (code, stated level) |
| Ternary | profile × expert × pathway | `expert_ratings` composite PK |
| Recursive (self) | an expert replaces another expert | `experts.replaces_expert → experts.expert_code` |

## 4. Normalization

* **1NF**: every attribute holds one value. Repeating groups from the paper forms became rows: the 22 self-ratings, the 17
  grades, the 11 Part V answers, the 2/1/0 code of each competency, and the four expert ratings of a grading row.
* **2NF**: every table with a composite key has only attributes that depend on the whole key (for example `posting_codes.code`
  depends on posting, competency and coder together).
* **3NF**: no non-key attribute depends on another non-key attribute. Look-ups were moved to their own tables: grade → score
  (`grade_conversion`), ratio → Saaty value (`saaty_scale`), n → RI (`random_index`), course → competency (`course_competency_map`).
* **Deliberate denormalization**: `model_weights` and the `assessment_*` tables store computed values (weights, C, S_p, RF_p).
  This is required by the paper: the weights are frozen before data collection, and each respondent's results must stay exactly
  as shown even if reference data changes later. The trigger `tg_model_weights_locked` prevents changes after locking.

## 5. Privacy design

* `accounts` (e-mail, name, password hash) is separate from every answer table, which use `respondent_uuid` (pseudonymization).
* Experts never touch the database. Their cards come from `vw_profile_card_*`, which expose only the code, status, grades and ratings.
* `validation_profiles` is the key file linking P01–P30 to UUIDs; the web app reads only `vw_validation_profile_codes`, which leaves the UUID out.
* `web_sessions` stores only a SHA-256 hash of each session cookie, so a copy of the table cannot sign anyone in.
* `consultation_requests` (GrowTern's practitioner directory, outside the study) links to `accounts`, not to
  `respondents`, and no analysis view or export reads it, so the requests never enter the study's data.
* `employer_name` is used only by the duplicate rule and is never shown in reports or exports.
* `sp_withdraw_respondent` and `sp_purge_study_data` implement withdrawal and the end-of-study deletion through cascading FKs.
* The web app's database user `careerpath_app` cannot read or change any table directly; it may only run the stored
  procedures and read the views (`10_security.sql`).
* The database is encrypted at rest with Transparent Data Encryption, and every connection uses TLS.

## 6. Delete rules

`ON DELETE CASCADE` is used where a child row has no meaning without its parent and must disappear with it: a
respondent's answers, scores and SUS responses (right to withdraw), an account's consultation requests, the cells and weights of a model, the rows of a
bootstrap run. Every other foreign key uses `NO ACTION`, so reference data (pathways, competencies, courses, grades) and
records that other records depend on (a locked model, an expert with ratings) cannot be deleted by accident.

