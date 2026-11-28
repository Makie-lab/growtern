# Data Dictionary Report (DDR)

Database `careerpath`, schema `careerpath`, Microsoft SQL (T-SQL): SQL Azure 12.0.2000.8. Generated from the live catalog by `node scripts/generate-ddr.mjs` on November 28, 2026 (views `careerpath.vw_dd_*`). Do not edit by hand: change the SQL and run the generator again. The same dictionary is shown in the system under *Research → Database → Data dictionary*.

Legend: **PK** primary key, **FK** foreign key, **UQ** unique, **CK** check, **DF** default, **ID** identity (auto-number).

## 1. Object summary

| Object | Count |
|---|---|
| Tables | 42 |
| PRIMARY KEY constraints | 42 |
| FOREIGN KEY constraints | 55 |
| UNIQUE constraints | 16 |
| UNIQUE filtered indexes | 2 |
| DEFAULT constraints | 44 |
| CHECK constraints | 74 |
| Stored procedures | 38 |
| Functions | 19 |
| Views | 102 |
| Triggers | 7 |
| Columns with a description | 230 |
| Columns | 230 |

## 2. Tables

| # | Module | Table | Description | Columns |
|---|---|---|---|---|
| 1 | Reference data (fixed before data collection) | [`competencies`](#competencies) | The 22 competencies (5 to 6 per pathway) of Questionnaire A Part III, with the framework anchor L_fw. | 7 |
| 2 | Reference data (fixed before data collection) | [`competency_level_descriptions`](#competency_level_descriptions) | The five level descriptions written for each competency (Part III). | 3 |
| 3 | Reference data (fixed before data collection) | [`course_competency_map`](#course_competency_map) | Many-to-many map of courses to the competencies that are a main topic of the course (Table 3.3). | 2 |
| 4 | Reference data (fixed before data collection) | [`courses`](#courses) | The 17 BSIT courses of Part IV (Table 3.3, PUPQC 2022 curriculum). | 5 |
| 5 | Reference data (fixed before data collection) | [`grade_conversion`](#grade_conversion) | Table 3.7: PUP grade to competency score G_i. | 3 |
| 6 | Reference data (fixed before data collection) | [`pathways`](#pathways) | The four career pathways covered by the system (Chapter 1, Scope). | 7 |
| 7 | Reference data (fixed before data collection) | [`proficiency_scale`](#proficiency_scale) | Table 3.1: common 1-to-5 scale for self-ratings and required levels, with SFIA levels and posting phrases. | 4 |
| 8 | Reference data (fixed before data collection) | [`random_index`](#random_index) | Saaty Random Index RI by matrix size n (Section 3.6.4). | 2 |
| 9 | Reference data (fixed before data collection) | [`saaty_scale`](#saaty_scale) | Table 3.6: frequency-ratio bins to Saaty 1-9 values. | 4 |
| 10 | Reference data (fixed before data collection) | [`survey_items`](#survey_items) | Part II items C1-C10 and S1-S10 with their sources (Table 3.2). | 6 |
| 11 | Reference data (fixed before data collection) | [`sus_items`](#sus_items) | Part V: the ten SUS items and the additional item 11. | 3 |
| 12 | Phase 1: job postings and the weight model | [`bootstrap_pathway_stability`](#bootstrap_pathway_stability) | Share of resamples keeping the same top-weighted competency per pathway. | 4 |
| 13 | Phase 1: job postings and the weight model | [`bootstrap_profile_stability`](#bootstrap_profile_stability) | Share of resamples in which each validation profile keeps the same top pathway. | 3 |
| 14 | Phase 1: job postings and the weight model | [`bootstrap_runs`](#bootstrap_runs) | A bootstrap weight-stability run: resamples and recorded seed (Section 3.6.4). | 5 |
| 15 | Phase 1: job postings and the weight model | [`bootstrap_weights`](#bootstrap_weights) | 95% percentile interval of each AHP weight across the resamples. | 4 |
| 16 | Phase 1: job postings and the weight model | [`coders`](#coders) | Researchers who code postings: one primary coder and one second coder. | 3 |
| 17 | Phase 1: job postings and the weight model | [`job_portals`](#job_portals) | Public job portals searched (JobStreet, LinkedIn Philippines, Indeed). | 2 |
| 18 | Phase 1: job postings and the weight model | [`job_postings`](#job_postings) | Saved Philippine entry-level postings (Job Posting Extraction Sheet). Inclusion rules 2-6 are CHECK / UNIQUE rules. | 18 |
| 19 | Phase 1: job postings and the weight model | [`learning_resources`](#learning_resources) | Two to three free external resources per competency, checked before data collection. | 9 |
| 20 | Phase 1: job postings and the weight model | [`model_matrix_cells`](#model_matrix_cells) | Every cell a_ij of the posting-based pairwise comparison matrix (Section 3.6.2). | 5 |
| 21 | Phase 1: job postings and the weight model | [`model_pathway_stats`](#model_pathway_stats) | lambda_max, CI and CR of each pathway matrix (Section 3.6.4). | 7 |
| 22 | Phase 1: job postings and the weight model | [`model_versions`](#model_versions) | A derived weight model. Exactly one is active; it is locked at the first respondent submission. | 6 |
| 23 | Phase 1: job postings and the weight model | [`model_weights`](#model_weights) | F(i), shares, AHP / direct-rating / equal weights, L_post, L_fw and R_i,p per competency. | 11 |
| 24 | Phase 1: job postings and the weight model | [`posting_codes`](#posting_codes) | Code 2 (required), 1 (preferred) or 0 (not listed) and stated level of each competency, per posting and coder. | 6 |
| 25 | Phase 1: job postings and the weight model | [`posting_extra_skills`](#posting_extra_skills) | Listed skills that match no competency of the pathway (competency-list check, Section 3.5). | 2 |
| 26 | Phase 2: respondents (Questionnaire A) | [`accounts`](#accounts) | Login details. Stored apart from the answers; no student numbers. | 7 |
| 27 | Phase 2: respondents (Questionnaire A) | [`assessment_competency_scores`](#assessment_competency_scores) | A_i, G_i, C_i,p, R_i,p, deficit and weighted gap of each competency (Section 3.6.6). | 8 |
| 28 | Phase 2: respondents (Questionnaire A) | [`assessment_pathway_scores`](#assessment_pathway_scores) | Match score S_p under AHP, DR, EW and the input / grade-weight variants; RF_p for AHP. | 5 |
| 29 | Phase 2: respondents (Questionnaire A) | [`assessments`](#assessments) | One submission per respondent; the model used and the recommended pathway. | 7 |
| 30 | Phase 2: respondents (Questionnaire A) | [`course_grades`](#course_grades) | Part IV: final PUP grade, "Not yet taken or in progress", or "Did not pass or not taken" per course. | 4 |
| 31 | Phase 2: respondents (Questionnaire A) | [`respondent_survey_checks`](#respondent_survey_checks) | Part II statements checked by each respondent (many-to-many). | 2 |
| 32 | Phase 2: respondents (Questionnaire A) | [`respondents`](#respondents) | One respondent per account, keyed by a random UUID: consent, Part I, Part II "Others", grade confirmation. | 15 |
| 33 | Phase 2: respondents (Questionnaire A) | [`self_ratings`](#self_ratings) | Part III self-ratings A_i (1-5) for the 22 competencies. | 3 |
| 34 | Phase 2: respondents (Questionnaire A) | [`sus_responses`](#sus_responses) | Part V answers (1-5), allowed only after the results were viewed. | 4 |
| 35 | Phase 3: validation (Questionnaires B and C) | [`expert_block_assignments`](#expert_block_assignments) | Expert e rates blocks e, e+1, e+2 (cyclic), Questionnaire C Section 5. | 2 |
| 36 | Phase 3: validation (Questionnaires B and C) | [`expert_ratings`](#expert_ratings) | Blind readiness ratings (Table 3.4) of each assigned profile for the four pathways. | 5 |
| 37 | Phase 3: validation (Questionnaires B and C) | [`experts`](#experts) | Field experts who passed the Questionnaire B screening and signed consent and confidentiality. | 10 |
| 38 | Phase 3: validation (Questionnaires B and C) | [`validation_profiles`](#validation_profiles) | Key file linking P01-P30 to the respondent UUID and block. Researchers only. | 4 |
| 39 | Phase 3: validation (Questionnaires B and C) | [`validation_selections`](#validation_selections) | The random selection of the 30 profiles: seed, panel size and number of code draws. | 5 |
| 40 | System | [`audit_log`](#audit_log) | Who-did-what trail written by the stored procedures and triggers (no personal data). | 5 |
| 41 | System | [`consultation_requests`](#consultation_requests) | GrowTern feature outside the study: consultation requests to the listed practitioners. Not linked to answers or scores; not used in the analysis. | 8 |
| 42 | System | [`web_sessions`](#web_sessions) | Sign-in sessions of the web app (hash of the cookie, data, expiry); kept in the database so the app works on hosts with several short-lived copies (Vercel functions). | 5 |

## 3. Columns and constraints by table

### competencies

The 22 competencies (5 to 6 per pathway) of Questionnaire A Part III, with the framework anchor L_fw.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `competency_id` | smallint | NOT NULL | PK |  |  | Key of the competency (1-22). |
| `code` | char(3) | NOT NULL | UQ, CK |  |  | Short code shown in the questionnaire (SD1 ... DA5); unique. |
| `pathway_id` | smallint | NOT NULL | FK, UQ |  | `pathways.pathway_id` | Pathway the competency belongs to. |
| `seq` | smallint | NOT NULL | UQ, CK |  |  | Order of the competency within its pathway. |
| `name` | varchar(100) | NOT NULL |  |  |  | Competency name as printed in Questionnaire A Part III. |
| `framework_level` | smallint | NULL | CK |  |  | L_fw: entry-level anchor from O*NET / SFIA / NICE (2-4), recorded before posting collection. |
| `framework_source` | varchar(120) | NULL |  |  |  | O*NET / SFIA / NICE reference for L_fw; "DRAFT:" until two researchers confirm it. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_competencies` | PRIMARY KEY | competency_id |  |
| `fk_competencies_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `uq_competencies_code` | UNIQUE | code |  |
| `uq_competencies_pathway_seq` | UNIQUE | pathway_id, seq |  |
| `chk_competencies_code` | CHECK | code | `((left([code],(2))='DA' OR left([code],(2))='SA' OR left([code],(2))='TS' OR left([code],(2))='SD') AND right([code],(1)) like '[1-6]')` |
| `chk_competencies_lfw` | CHECK | framework_level | `([framework_level] IS NULL OR [framework_level]>=(2) AND [framework_level]<=(4))` |
| `chk_competencies_seq` | CHECK | seq | `([seq]>=(1) AND [seq]<=(6))` |

### competency_level_descriptions

The five level descriptions written for each competency (Part III).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | The competency. |
| `level` | smallint | NOT NULL | PK, FK |  | `proficiency_scale.level` | Proficiency level 1-5 (FK to proficiency_scale). |
| `description` | varchar(200) | NOT NULL |  |  |  | What a respondent at this level can do, shown next to the rating buttons. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_competency_level_descriptions` | PRIMARY KEY | competency_id, level |  |
| `fk_cld_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE CASCADE` |
| `fk_cld_level` | FOREIGN KEY | level | `REFERENCES proficiency_scale (level) ON DELETE NO ACTION` |

### course_competency_map

Many-to-many map of courses to the competencies that are a main topic of the course (Table 3.3).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `course_id` | smallint | NOT NULL | PK, FK |  | `courses.course_id` | The course. |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | A competency that is a main topic of the course (Table 3.3). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_course_competency_map` | PRIMARY KEY | course_id, competency_id |  |
| `fk_ccm_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE CASCADE` |
| `fk_ccm_course` | FOREIGN KEY | course_id | `REFERENCES courses (course_id) ON DELETE CASCADE` |

### courses

The 17 BSIT courses of Part IV (Table 3.3, PUPQC 2022 curriculum).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `course_id` | smallint | NOT NULL | PK |  |  | Key of the course (1-17). |
| `course_no` | smallint | NOT NULL | UQ, CK |  |  | Item number in Part IV. |
| `course_code` | varchar(30) | NOT NULL |  |  |  | PUPQC course code. |
| `title` | varchar(150) | NOT NULL |  |  |  | Course title. |
| `is_elective` | bit | NOT NULL | DF | `((0))` |  | 1 for the elective courses of Table 3.3. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_courses` | PRIMARY KEY | course_id |  |
| `uq_courses_no` | UNIQUE | course_no |  |
| `chk_courses_no` | CHECK | course_no | `([course_no]>=(1) AND [course_no]<=(17))` |
| `df_courses_elective` | DEFAULT | is_elective | `((0))` |

### grade_conversion

Table 3.7: PUP grade to competency score G_i.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `pup_grade` | decimal(3,2) | NOT NULL | PK, CK |  |  | PUP grade (1.00, 1.25 ... 3.00). |
| `converted_score` | decimal(2,1) | NOT NULL | CK |  |  | G score 1-5 (Table 3.7). |
| `description` | varchar(30) | NOT NULL |  |  |  | PUP meaning of the grade (Excellent ... Passing). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_grade_conversion` | PRIMARY KEY | pup_grade |  |
| `chk_grade_score` | CHECK | converted_score | `([converted_score]>=(1.0) AND [converted_score]<=(5.0))` |
| `chk_grade_value` | CHECK | pup_grade | `([pup_grade]=(3.00) OR [pup_grade]=(2.75) OR [pup_grade]=(2.50) OR [pup_grade]=(2.25) OR [pup_grade]=(2.00) OR [pup_grade]=(1.75) OR [pup_grade]=(1.50) OR [pup_grade]=(1.25) OR [pup_grade]=(1.00))` |

### pathways

The four career pathways covered by the system (Chapter 1, Scope).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `pathway_id` | smallint | NOT NULL | PK |  |  | Key of the pathway (1-4). |
| `code` | char(2) | NOT NULL | UQ, CK |  |  | SD, TS, SA or DA. |
| `name` | varchar(60) | NOT NULL | UQ |  |  | Pathway name. |
| `description` | varchar(400) | NOT NULL |  |  |  | What the pathway covers (Chapter 1, Scope). |
| `display_order` | smallint | NOT NULL | UQ |  |  | Order used for display and for breaking ties in the recommendation. |
| `min_postings` | smallint | NOT NULL | DF | `((30))` |  | Minimum included postings (30, Section 3.2). |
| `target_postings` | smallint | NOT NULL | DF | `((38))` |  | Target included postings (38). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_pathways` | PRIMARY KEY | pathway_id |  |
| `uq_pathways_code` | UNIQUE | code |  |
| `uq_pathways_name` | UNIQUE | name |  |
| `uq_pathways_order` | UNIQUE | display_order |  |
| `chk_pathways_code` | CHECK | code | `([code]='DA' OR [code]='SA' OR [code]='TS' OR [code]='SD')` |
| `chk_pathways_postings` | CHECK |  | `([min_postings]>(0) AND [target_postings]>=[min_postings])` |
| `df_pathways_min` | DEFAULT | min_postings | `((30))` |
| `df_pathways_target` | DEFAULT | target_postings | `((38))` |

### proficiency_scale

Table 3.1: common 1-to-5 scale for self-ratings and required levels, with SFIA levels and posting phrases.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `level` | smallint | NOT NULL | PK, CK |  |  | Level 1-5. |
| `meaning` | varchar(120) | NOT NULL |  |  |  | What the level means (Table 3.1). |
| `sfia_level` | varchar(60) | NOT NULL |  |  |  | Matching SFIA level. |
| `posting_phrases` | varchar(300) | NOT NULL |  |  |  | Posting phrases coded at this level. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_proficiency_scale` | PRIMARY KEY | level |  |
| `chk_proficiency_level` | CHECK | level | `([level]>=(1) AND [level]<=(5))` |

### random_index

Saaty Random Index RI by matrix size n (Section 3.6.4).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `n` | smallint | NOT NULL | PK |  |  | Matrix size n. |
| `ri` | decimal(4,2) | NOT NULL |  |  |  | Saaty Random Index (1.12 for n = 5, 1.24 for n = 6). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_random_index` | PRIMARY KEY | n |  |
| `chk_random_index` | CHECK |  | `([n]>=(1) AND [n]<=(10) AND [ri]>=(0))` |

### saaty_scale

Table 3.6: frequency-ratio bins to Saaty 1-9 values.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `saaty_value` | smallint | NOT NULL | PK, CK |  |  | Saaty value 1-9. |
| `ratio_min` | decimal(5,2) | NOT NULL | UQ |  |  | Lowest frequency ratio of the bin (Table 3.6). |
| `ratio_max` | decimal(5,2) | NULL |  |  |  | Highest ratio of the bin; NULL for the open top bin. |
| `meaning` | varchar(60) | NOT NULL |  |  |  | Saaty verbal meaning. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_saaty_scale` | PRIMARY KEY | saaty_value |  |
| `uq_saaty_ratio_min` | UNIQUE | ratio_min |  |
| `chk_saaty_range` | CHECK |  | `([ratio_max] IS NULL OR [ratio_max]>[ratio_min])` |
| `chk_saaty_value` | CHECK | saaty_value | `([saaty_value]>=(1) AND [saaty_value]<=(9))` |

### survey_items

Part II items C1-C10 and S1-S10 with their sources (Table 3.2).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `item_code` | varchar(3) | NOT NULL | PK, CK |  |  | C1-C10 (challenges) or S1-S10 (strategies). |
| `item_type` | varchar(10) | NOT NULL | UQ, CK |  |  | challenge or strategy. |
| `seq` | smallint | NOT NULL | UQ |  |  | Order within the type. |
| `statement` | varchar(200) | NOT NULL |  |  |  | Statement printed in Part II. |
| `short_form` | varchar(80) | NOT NULL |  |  |  | Short label used in the result tables. |
| `source` | varchar(150) | NOT NULL |  |  |  | Literature source of the item (Table 3.2). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_survey_items` | PRIMARY KEY | item_code |  |
| `uq_survey_items_type_seq` | UNIQUE | item_type, seq |  |
| `chk_survey_item_code` | CHECK | item_code | `([item_code] like '[CS][1-9]' OR ([item_code]='S10' OR [item_code]='C10'))` |
| `chk_survey_item_type` | CHECK | item_type | `([item_type]='strategy' OR [item_type]='challenge')` |

### sus_items

Part V: the ten SUS items and the additional item 11.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `item_no` | smallint | NOT NULL | PK, CK |  |  | 1-10 SUS items, 11 the additional item. |
| `statement` | varchar(200) | NOT NULL |  |  |  | Statement printed in Part V. |
| `is_sus` | bit | NOT NULL | DF | `((1))` |  | 1 for the ten SUS items; 0 for item 11 (not part of the SUS score). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_sus_items` | PRIMARY KEY | item_no |  |
| `chk_sus_item_11` | CHECK |  | `([item_no]=(11) AND [is_sus]=(0) OR [item_no]<>(11) AND [is_sus]=(1))` |
| `chk_sus_item_no` | CHECK | item_no | `([item_no]>=(1) AND [item_no]<=(11))` |
| `df_sus_items_is_sus` | DEFAULT | is_sus | `((1))` |

### bootstrap_pathway_stability

Share of resamples keeping the same top-weighted competency per pathway.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `run_id` | int | NOT NULL | PK, FK |  | `bootstrap_runs.run_id` | The bootstrap run. |
| `pathway_id` | smallint | NOT NULL | PK, FK |  | `pathways.pathway_id` | The pathway. |
| `top_competency_id` | smallint | NOT NULL | FK |  | `competencies.competency_id` | Top-weighted competency in the full-sample model. |
| `top_keep_pct` | decimal(6,2) | NOT NULL | CK |  |  | Percent of resamples in which it stays the top-weighted competency. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_bootstrap_pathway_stability` | PRIMARY KEY | run_id, pathway_id |  |
| `fk_bps_comp` | FOREIGN KEY | top_competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_bps_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `fk_bps_run` | FOREIGN KEY | run_id | `REFERENCES bootstrap_runs (run_id) ON DELETE CASCADE` |
| `chk_bps_pct` | CHECK | top_keep_pct | `([top_keep_pct]>=(0) AND [top_keep_pct]<=(100))` |

### bootstrap_profile_stability

Share of resamples in which each validation profile keeps the same top pathway.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `run_id` | int | NOT NULL | PK, FK |  | `bootstrap_runs.run_id` | The bootstrap run. |
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, FK |  | `respondents.respondent_uuid` | A validation profile's respondent. |
| `keep_pct` | decimal(6,2) | NOT NULL | CK |  |  | Percent of resamples in which the profile keeps the same top pathway. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_bootstrap_profile_stability` | PRIMARY KEY | run_id, respondent_uuid |  |
| `fk_bprs_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE NO ACTION` |
| `fk_bprs_run` | FOREIGN KEY | run_id | `REFERENCES bootstrap_runs (run_id) ON DELETE CASCADE` |
| `chk_bprs_pct` | CHECK | keep_pct | `([keep_pct]>=(0) AND [keep_pct]<=(100))` |

### bootstrap_runs

A bootstrap weight-stability run: resamples and recorded seed (Section 3.6.4).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `run_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `model_id` | int | NOT NULL | FK |  | `model_versions.model_id` | The model whose weights were resampled. |
| `resamples` | int | NOT NULL | CK, DF | `((1000))` |  | Number of resamples B (1,000 in Section 3.6.4). |
| `seed` | int | NOT NULL |  |  |  | Recorded random seed; the same seed reproduces the run. |
| `run_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the run was made (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_bootstrap_runs` | PRIMARY KEY | run_id |  |
| `fk_br_model` | FOREIGN KEY | model_id | `REFERENCES model_versions (model_id) ON DELETE CASCADE` |
| `chk_br_resamples` | CHECK | resamples | `([resamples]>=(10) AND [resamples]<=(10000))` |
| `df_bootstrap_resamples` | DEFAULT | resamples | `((1000))` |
| `df_bootstrap_run_at` | DEFAULT | run_at | `(sysutcdatetime())` |

### bootstrap_weights

95% percentile interval of each AHP weight across the resamples.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `run_id` | int | NOT NULL | PK, FK |  | `bootstrap_runs.run_id` | The bootstrap run. |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | The competency. |
| `ci_low` | decimal(10,8) | NOT NULL |  |  |  | 2.5th percentile of the AHP weight across the resamples. |
| `ci_high` | decimal(10,8) | NOT NULL |  |  |  | 97.5th percentile of the AHP weight across the resamples. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_bootstrap_weights` | PRIMARY KEY | run_id, competency_id |  |
| `fk_bw_comp` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_bw_run` | FOREIGN KEY | run_id | `REFERENCES bootstrap_runs (run_id) ON DELETE CASCADE` |
| `chk_bw_ci` | CHECK |  | `([ci_low]<=[ci_high])` |

### coders

Researchers who code postings: one primary coder and one second coder.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `coder_id` | smallint | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `name` | varchar(80) | NOT NULL | UQ |  |  | Researcher who codes postings. |
| `coder_role` | varchar(10) | NOT NULL | CK, DF | `('primary')` |  | primary (codes every posting) or second (codes the 20-posting agreement sample). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_coders` | PRIMARY KEY | coder_id |  |
| `uq_coders_name` | UNIQUE | name |  |
| `chk_coders_role` | CHECK | coder_role | `([coder_role]='second' OR [coder_role]='primary')` |
| `df_coders_role` | DEFAULT | coder_role | `('primary')` |

### job_portals

Public job portals searched (JobStreet, LinkedIn Philippines, Indeed).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `portal_id` | smallint | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `name` | varchar(40) | NOT NULL | UQ |  |  | Portal name (JobStreet, LinkedIn Philippines, Indeed). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_job_portals` | PRIMARY KEY | portal_id |  |
| `uq_job_portals` | UNIQUE | name |  |

### job_postings

Saved Philippine entry-level postings (Job Posting Extraction Sheet). Inclusion rules 2-6 are CHECK / UNIQUE rules.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `posting_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `posting_ref` | varchar(20) | NOT NULL | UQ |  |  | Reference written on the Extraction Sheet (e.g. SD-001); unique. |
| `pathway_id` | smallint | NOT NULL | FK |  | `pathways.pathway_id` | Pathway the posting was searched for. |
| `portal_id` | smallint | NOT NULL | FK |  | `job_portals.portal_id` | Portal where it was found. |
| `title` | varchar(200) | NOT NULL |  |  |  | Job title as posted; CHECK rejects senior, lead, manager and similar titles (rule 3). |
| `title_keyword` | varchar(80) | NOT NULL |  |  |  | Search keyword that found it. |
| `entry_rule` | varchar(15) | NOT NULL | CK |  |  | Why it counts as entry level: fresh_graduate, max_2_years or entry_title (rule 2). |
| `employer_name` | varchar(150) | NOT NULL |  |  |  | Used only for the duplicate rule; never reported. |
| `city` | varchar(80) | NULL |  |  |  | City of the job. |
| `country` | varchar(40) | NOT NULL | DF | `('Philippines')` |  | Inclusion rule 1: an included posting must be in the Philippines. |
| `access_date` | date | NOT NULL |  |  |  | Date the researchers saved the posting. |
| `posting_date` | date | NULL |  |  |  | Date the employer posted it, if shown; not after access_date. |
| `saved_file` | varchar(200) | NOT NULL |  |  |  | File name of the saved copy (PDF or screenshot). |
| `is_bpo` | bit | NOT NULL | DF | `((0))` |  | 1 for BPO technical-support accounts; allowed only in Technical Support (rule 6). |
| `is_sample` | bit | NOT NULL | DF | `((0))` |  | 1 for demo postings created by 90_demo_data.sql. |
| `status` | varchar(10) | NOT NULL | CK, DF | `('included')` |  | included or excluded. |
| `exclusion_reason` | varchar(300) | NULL |  |  |  | Required when status = excluded. |
| `created_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the record was created (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_job_postings` | PRIMARY KEY | posting_id |  |
| `fk_job_postings_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `fk_job_postings_portal` | FOREIGN KEY | portal_id | `REFERENCES job_portals (portal_id) ON DELETE NO ACTION` |
| `uq_job_postings_duplicate` | UNIQUE (filtered) | pathway_id, employer_name, title | `WHERE ([status]='included')` |
| `uq_job_postings_ref` | UNIQUE | posting_ref |  |
| `chk_job_postings_bpo` | CHECK |  | `([is_bpo]=(0) OR [pathway_id]=(2))` |
| `chk_job_postings_country` | CHECK |  | `([status]='excluded' OR [country]='Philippines')` |
| `chk_job_postings_dates` | CHECK |  | `([posting_date] IS NULL OR [posting_date]<=[access_date])` |
| `chk_job_postings_reason` | CHECK |  | `([status]='included' OR [exclusion_reason] IS NOT NULL)` |
| `chk_job_postings_rule` | CHECK | entry_rule | `([entry_rule]='entry_title' OR [entry_rule]='max_2_years' OR [entry_rule]='fresh_graduate')` |
| `chk_job_postings_status` | CHECK | status | `([status]='excluded' OR [status]='included')` |
| `chk_job_postings_title` | CHECK |  | `([status]='excluded' OR NOT (' '+[title])+' ' like '%[^a-z]senior[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]sr[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]lead[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]principal[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]manager[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]head[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]supervisor[^a-z]%' AND NOT (' '+[title])+' ' like '%[^a-z]architect[^a-z]%')` |
| `df_job_postings_bpo` | DEFAULT | is_bpo | `((0))` |
| `df_job_postings_country` | DEFAULT | country | `('Philippines')` |
| `df_job_postings_created` | DEFAULT | created_at | `(sysutcdatetime())` |
| `df_job_postings_sample` | DEFAULT | is_sample | `((0))` |
| `df_job_postings_status` | DEFAULT | status | `('included')` |

### learning_resources

Two to three free external resources per competency, checked before data collection.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `resource_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `competency_id` | smallint | NOT NULL | FK, UQ |  | `competencies.competency_id` | The one competency the resource is tagged to. |
| `title` | varchar(150) | NOT NULL |  |  |  | Resource title. |
| `provider` | varchar(80) | NOT NULL |  |  |  | Publisher or platform. |
| `url` | varchar(300) | NOT NULL | UQ, CK |  |  | Link opened from the results page (the system does not record clicks). |
| `resource_type` | varchar(15) | NOT NULL | CK, DF | `('course')` |  | course, tutorial, documentation or video. |
| `is_free` | bit | NOT NULL | CK, DF | `((1))` |  | Must be 1: only free resources are listed. |
| `checked_on` | date | NULL |  |  |  | Date a researcher opened and verified the link (Section 3.5 Step 4). |
| `is_active` | bit | NOT NULL | DF | `((1))` |  | 0 when retired; the list is fixed during data collection. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_learning_resources` | PRIMARY KEY | resource_id |  |
| `fk_lr_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE CASCADE` |
| `uq_learning_resources_url` | UNIQUE | competency_id, url |  |
| `chk_lr_free` | CHECK | is_free | `([is_free]=(1))` |
| `chk_lr_type` | CHECK | resource_type | `([resource_type]='video' OR [resource_type]='documentation' OR [resource_type]='practice' OR [resource_type]='tutorial' OR [resource_type]='course')` |
| `chk_lr_url` | CHECK | url | `([url] like 'https://%')` |
| `df_lr_active` | DEFAULT | is_active | `((1))` |
| `df_lr_free` | DEFAULT | is_free | `((1))` |
| `df_lr_type` | DEFAULT | resource_type | `('course')` |

### model_matrix_cells

Every cell a_ij of the posting-based pairwise comparison matrix (Section 3.6.2).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `model_id` | int | NOT NULL | PK, FK |  | `model_versions.model_id` | The model. |
| `row_competency` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | Competency i (row). |
| `col_competency` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | Competency j (column). |
| `ratio` | decimal(8,2) | NOT NULL |  |  |  | r_ij = (F(i)+1)/(F(j)+1), rounded half up to two decimals. |
| `saaty_value` | decimal(14,10) | NOT NULL | CK |  |  | a_ij from Table 3.6 (reciprocal when r_ij < 1). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_model_matrix_cells` | PRIMARY KEY | model_id, row_competency, col_competency |  |
| `fk_mmc_col` | FOREIGN KEY | col_competency | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_mmc_model` | FOREIGN KEY | model_id | `REFERENCES model_versions (model_id) ON DELETE CASCADE` |
| `fk_mmc_row` | FOREIGN KEY | row_competency | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `chk_mmc_value` | CHECK | saaty_value | `([saaty_value]>(0))` |

### model_pathway_stats

lambda_max, CI and CR of each pathway matrix (Section 3.6.4).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `model_id` | int | NOT NULL | PK, FK |  | `model_versions.model_id` | The model. |
| `pathway_id` | smallint | NOT NULL | PK, FK |  | `pathways.pathway_id` | The pathway matrix. |
| `n_postings` | smallint | NOT NULL |  |  |  | Included postings N_p used. |
| `lambda_max` | decimal(12,6) | NOT NULL |  |  |  | Principal eigenvalue estimate: mean of (A w)_i / w_i. |
| `consistency_index` | decimal(12,6) | NOT NULL |  |  |  | CI = (lambda_max - n)/(n - 1). |
| `consistency_ratio` | decimal(12,6) | NOT NULL |  |  |  | CR = CI / RI. |
| `is_consistent` | bit | NOT NULL |  |  |  | 1 when CR <= 0.10; a failing matrix is kept and reported, never adjusted. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_model_pathway_stats` | PRIMARY KEY | model_id, pathway_id |  |
| `fk_mps_model` | FOREIGN KEY | model_id | `REFERENCES model_versions (model_id) ON DELETE CASCADE` |
| `fk_mps_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `chk_mps_consistent` | CHECK |  | `([is_consistent]=(1) AND [consistency_ratio]<=(0.10) OR [is_consistent]=(0) AND [consistency_ratio]>(0.10))` |

### model_versions

A derived weight model. Exactly one is active; it is locked at the first respondent submission.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `model_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `created_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When sp_build_model created it (UTC). |
| `notes` | varchar(300) | NULL |  |  |  | Researchers' note on the model. |
| `uses_sample_data` | bit | NOT NULL | DF | `((0))` |  | 1 when built from demo sample postings. |
| `is_active` | bit | NOT NULL | DF | `((0))` |  | 1 for the model the scoring engine reads; at most one (filtered unique index). |
| `locked_at` | datetime2(0) | NULL |  |  |  | Set at the first Part IV submission; a locked model never changes. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_model_versions` | PRIMARY KEY | model_id |  |
| `uq_model_versions_active` | UNIQUE (filtered) | is_active | `WHERE ([is_active]=(1))` |
| `chk_model_lock` | CHECK |  | `([locked_at] IS NULL OR [is_active]=(1))` |
| `df_model_versions_active` | DEFAULT | is_active | `((0))` |
| `df_model_versions_created` | DEFAULT | created_at | `(sysutcdatetime())` |
| `df_model_versions_sample` | DEFAULT | uses_sample_data | `((0))` |

### model_weights

F(i), shares, AHP / direct-rating / equal weights, L_post, L_fw and R_i,p per competency.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `model_id` | int | NOT NULL | PK, FK |  | `model_versions.model_id` | The model. |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | The competency. |
| `f_score` | int | NOT NULL |  |  |  | F(i) = sum of codes over the included postings of the pathway. |
| `n_listing` | int | NOT NULL |  |  |  | Postings that list the competency (code 1 or 2). |
| `share` | decimal(6,4) | NOT NULL |  |  |  | s_i = postings listing the competency / N_p. |
| `ahp_weight` | decimal(10,8) | NOT NULL |  |  |  | AHP weight w_i,p (column normalisation and row averages, Section 3.6.3). |
| `dr_weight` | decimal(10,8) | NOT NULL |  |  |  | Direct-rating weight r_i = 1 + 4 s_i, normalised (Section 3.6.7). |
| `ew_weight` | decimal(10,8) | NOT NULL |  |  |  | Equal weight 1/m. |
| `l_post` | smallint | NULL |  |  |  | L_post: median level stated in the postings that state one. |
| `l_fw` | smallint | NULL |  |  |  | L_fw copied from competencies when the model was built. |
| `required_level` | smallint | NOT NULL | CK |  |  | R_i,p from L_post and L_fw, kept between 2 and 4. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_model_weights` | PRIMARY KEY | model_id, competency_id |  |
| `fk_mw_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_mw_model` | FOREIGN KEY | model_id | `REFERENCES model_versions (model_id) ON DELETE CASCADE` |
| `chk_mw_required` | CHECK | required_level | `([required_level]>=(2) AND [required_level]<=(4))` |
| `chk_mw_share` | CHECK |  | `([share]>=(0) AND [share]<=(1) AND [f_score]>=(0) AND [n_listing]>=(0))` |
| `chk_mw_weights` | CHECK |  | `([ahp_weight]>=(0) AND [ahp_weight]<=(1) AND ([dr_weight]>=(0) AND [dr_weight]<=(1)) AND ([ew_weight]>=(0) AND [ew_weight]<=(1)))` |

### posting_codes

Code 2 (required), 1 (preferred) or 0 (not listed) and stated level of each competency, per posting and coder.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `posting_id` | int | NOT NULL | PK, FK |  | `job_postings.posting_id` | The posting. |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | A competency of the posting's own pathway (trigger tg_posting_codes_pathway). |
| `coder_id` | smallint | NOT NULL | PK, FK |  | `coders.coder_id` | The coder. |
| `code` | smallint | NOT NULL | CK, DF | `((0))` |  | 2 = required, 1 = preferred, 0 = not listed. |
| `stated_phrase` | varchar(120) | NULL |  |  |  | Phrase in the posting that gave the level (e.g. "working knowledge"). |
| `stated_level` | smallint | NULL | CK |  |  | Level stated in the posting on the Table 3.1 scale; NULL = no stated level. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_posting_codes` | PRIMARY KEY | posting_id, competency_id, coder_id |  |
| `fk_posting_codes_coder` | FOREIGN KEY | coder_id | `REFERENCES coders (coder_id) ON DELETE NO ACTION` |
| `fk_posting_codes_comp` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_posting_codes_posting` | FOREIGN KEY | posting_id | `REFERENCES job_postings (posting_id) ON DELETE CASCADE` |
| `chk_posting_codes_code` | CHECK | code | `([code]=(2) OR [code]=(1) OR [code]=(0))` |
| `chk_posting_codes_level` | CHECK | stated_level | `([stated_level] IS NULL OR [stated_level]>=(2) AND [stated_level]<=(5))` |
| `chk_posting_codes_unlisted` | CHECK |  | `([code]>(0) OR [stated_level] IS NULL)` |
| `df_posting_codes_code` | DEFAULT | code | `((0))` |

### posting_extra_skills

Listed skills that match no competency of the pathway (competency-list check, Section 3.5).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `posting_id` | int | NOT NULL | PK, FK |  | `job_postings.posting_id` | The posting. |
| `skill_name` | varchar(80) | NOT NULL | PK |  |  | A listed skill that matches none of the pathway's competencies. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_posting_extra_skills` | PRIMARY KEY | posting_id, skill_name |  |
| `fk_pes_posting` | FOREIGN KEY | posting_id | `REFERENCES job_postings (posting_id) ON DELETE CASCADE` |

### accounts

Login details. Stored apart from the answers; no student numbers.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `account_id` | int | NOT NULL | PK, ID |  |  | Surrogate key of the account (identity). |
| `email` | varchar(150) | NOT NULL | UQ, CK |  |  | Sign-in e-mail, stored in lower case; unique. |
| `display_name` | varchar(80) | NOT NULL |  |  |  | Name shown in the menu bar. |
| `password_hash` | varchar(255) | NOT NULL |  |  |  | bcrypt hash made by the web app; the plain password is never stored. |
| `role` | varchar(10) | NOT NULL | CK, DF | `('respondent')` |  | respondent or researcher. |
| `created_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the account was created (UTC). |
| `last_login_at` | datetime2(0) | NULL |  |  |  | Last successful sign-in (UTC), set by sp_record_login. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_accounts` | PRIMARY KEY | account_id |  |
| `uq_accounts_email` | UNIQUE | email |  |
| `chk_accounts_email` | CHECK | email | `([email]=(lower([email])) collate Latin1_General_BIN2 AND [email] like '%_@_%._%' AND NOT [email] like '% %')` |
| `chk_accounts_role` | CHECK | role | `([role]='researcher' OR [role]='respondent')` |
| `df_accounts_created` | DEFAULT | created_at | `(sysutcdatetime())` |
| `df_accounts_role` | DEFAULT | role | `('respondent')` |

### assessment_competency_scores

A_i, G_i, C_i,p, R_i,p, deficit and weighted gap of each competency (Section 3.6.6).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `assessment_id` | int | NOT NULL | PK, FK |  | `assessments.assessment_id` | The submission (FK to assessments). |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | The competency scored. |
| `a_score` | decimal(6,3) | NOT NULL |  |  |  | A_i: the respondent's Part III self-rating (1-5). |
| `g_score` | decimal(6,3) | NULL |  |  |  | G_i: mean converted grade of mapped courses with a final grade; NULL if none. |
| `c_score` | decimal(6,3) | NOT NULL |  |  |  | C_i,p = (A_i + G_i)/2, or A_i when G_i is NULL. |
| `required_level` | smallint | NOT NULL |  |  |  | R_i,p of the locked model used for this submission. |
| `deficit` | decimal(6,3) | NOT NULL |  |  |  | max(0, R_i,p - C_i,p). |
| `weighted_gap` | decimal(12,8) | NOT NULL |  |  |  | w_i,p x deficit; the three largest per pathway are the top gaps. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_assessment_competency_scores` | PRIMARY KEY | assessment_id, competency_id |  |
| `fk_acs_assessment` | FOREIGN KEY | assessment_id | `REFERENCES assessments (assessment_id) ON DELETE CASCADE` |
| `fk_acs_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `chk_acs_deficit` | CHECK |  | `([deficit]>=(0) AND [weighted_gap]>=(0))` |
| `chk_acs_range` | CHECK |  | `([a_score]>=(1) AND [a_score]<=(5) AND ([c_score]>=(1) AND [c_score]<=(5)) AND ([g_score] IS NULL OR [g_score]>=(1) AND [g_score]<=(5)))` |

### assessment_pathway_scores

Match score S_p under AHP, DR, EW and the input / grade-weight variants; RF_p for AHP.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `assessment_id` | int | NOT NULL | PK, FK |  | `assessments.assessment_id` | The submission (FK to assessments). |
| `pathway_id` | smallint | NOT NULL | PK, FK |  | `pathways.pathway_id` | The pathway scored. |
| `method` | varchar(12) | NOT NULL | PK, CK |  |  | AHP, DR, EW, or a variant: AHP_SELF, AHP_GRADE, AHP_G30, AHP_G70. |
| `match_score` | decimal(10,6) | NOT NULL | CK |  |  | S_p = sum of w_i x C_i,p under the method's weights. |
| `requirement_fit` | decimal(7,3) | NULL |  |  |  | RF_p = 100 x sum w_i x min(C/R, 1). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_assessment_pathway_scores` | PRIMARY KEY | assessment_id, pathway_id, method |  |
| `fk_aps_assessment` | FOREIGN KEY | assessment_id | `REFERENCES assessments (assessment_id) ON DELETE CASCADE` |
| `fk_aps_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `chk_aps_method` | CHECK | method | `([method]='AHP_G70' OR [method]='AHP_G30' OR [method]='AHP_GRADE' OR [method]='AHP_SELF' OR [method]='EW' OR [method]='DR' OR [method]='AHP')` |
| `chk_aps_rf` | CHECK |  | `([method]='AHP' AND ([requirement_fit]>=(0) AND [requirement_fit]<=(100)) OR [method]<>'AHP' AND [requirement_fit] IS NULL)` |
| `chk_aps_score` | CHECK | match_score | `([match_score]>=(0) AND [match_score]<=(5))` |

### assessments

One submission per respondent; the model used and the recommended pathway.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `assessment_id` | int | NOT NULL | PK, ID |  |  | Surrogate key of the submission (identity). |
| `respondent_uuid` | uniqueidentifier | NOT NULL | FK, UQ |  | `respondents.respondent_uuid` | The respondent; unique, so one complete response per person. |
| `model_id` | int | NOT NULL | FK |  | `model_versions.model_id` | The locked weight model used to score this submission. |
| `submitted_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When Part IV was submitted (UTC); answers are frozen afterward. |
| `results_viewed_at` | datetime2(0) | NULL |  |  |  | When the results page was first opened; Part V is allowed only after it. |
| `is_straightline` | bit | NOT NULL | DF | `((0))` |  | 1 when all 22 self-ratings are the same (flagged and kept, Section 3.6.12). |
| `top_pathway_id` | smallint | NOT NULL | FK |  | `pathways.pathway_id` | Recommended pathway: highest AHP match score, ties broken by SD, TS, SA, DA order. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_assessments` | PRIMARY KEY | assessment_id |  |
| `fk_assessments_model` | FOREIGN KEY | model_id | `REFERENCES model_versions (model_id) ON DELETE NO ACTION` |
| `fk_assessments_resp` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE CASCADE` |
| `fk_assessments_top` | FOREIGN KEY | top_pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `uq_assessments_resp` | UNIQUE | respondent_uuid |  |
| `chk_assessments_viewed` | CHECK |  | `([results_viewed_at] IS NULL OR [results_viewed_at]>=[submitted_at])` |
| `df_assessments_straight` | DEFAULT | is_straightline | `((0))` |
| `df_assessments_submitted` | DEFAULT | submitted_at | `(sysutcdatetime())` |

### course_grades

Part IV: final PUP grade, "Not yet taken or in progress", or "Did not pass or not taken" per course.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, FK |  | `respondents.respondent_uuid` | The respondent. |
| `course_id` | smallint | NOT NULL | PK, FK |  | `courses.course_id` | The course. |
| `grade_status` | varchar(10) | NOT NULL | CK, DF | `('graded')` |  | graded, not_yet (not yet taken or in progress) or not_passed (did not pass or not taken). |
| `pup_grade` | decimal(3,2) | NULL | FK |  | `grade_conversion.pup_grade` | Final PUP grade 1.00-3.00; present only when grade_status = graded (FK to grade_conversion). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_course_grades` | PRIMARY KEY | respondent_uuid, course_id |  |
| `fk_cg_course` | FOREIGN KEY | course_id | `REFERENCES courses (course_id) ON DELETE NO ACTION` |
| `fk_cg_grade` | FOREIGN KEY | pup_grade | `REFERENCES grade_conversion (pup_grade) ON DELETE NO ACTION` |
| `fk_cg_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE CASCADE` |
| `chk_cg_grade_present` | CHECK |  | `([grade_status]='graded' AND [pup_grade] IS NOT NULL OR [grade_status]<>'graded' AND [pup_grade] IS NULL)` |
| `chk_cg_status` | CHECK | grade_status | `([grade_status]='not_passed' OR [grade_status]='not_yet' OR [grade_status]='graded')` |
| `df_course_grades_status` | DEFAULT | grade_status | `('graded')` |

### respondent_survey_checks

Part II statements checked by each respondent (many-to-many).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, FK |  | `respondents.respondent_uuid` | The respondent. |
| `item_code` | varchar(3) | NOT NULL | PK, FK |  | `survey_items.item_code` | A Part II statement the respondent checked (C1-C10, S1-S10). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_respondent_survey_checks` | PRIMARY KEY | respondent_uuid, item_code |  |
| `fk_rsc_item` | FOREIGN KEY | item_code | `REFERENCES survey_items (item_code) ON DELETE NO ACTION` |
| `fk_rsc_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE CASCADE` |

### respondents

One respondent per account, keyed by a random UUID: consent, Part I, Part II "Others", grade confirmation.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, DF | `(newid())` |  | Random identifier under which every answer is stored (pseudonymization). |
| `account_id` | int | NOT NULL | FK, UQ |  | `accounts.account_id` | The account; unique, so one respondent per account. |
| `consent_eligible` | bit | NOT NULL |  |  |  | Consent box 1: confirms being a BSIT Graduating Student or Fresh Graduate of PUPQC. |
| `consent_participate` | bit | NOT NULL |  |  |  | Consent box 2: agrees to take part. Both boxes are required (CHECK). |
| `consent_expert_review` | bit | NOT NULL | DF | `((0))` |  | Optional consent to have the anonymized profile reviewed by field experts. |
| `consented_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When consent was given (UTC). |
| `respondent_status` | varchar(15) | NULL | CK |  |  | Part I item 1: graduating or fresh_graduate. |
| `grad_month` | smallint | NULL | CK |  |  | Part I item 2: month of (expected) graduation. |
| `grad_year` | smallint | NULL | CK |  |  | Part I item 2: year of (expected) graduation. |
| `current_job_pathway` | varchar(12) | NULL | CK |  |  | Part I item 3 (fresh graduates only): pathway of the current job, other_it, non_it or not_working. |
| `part2_completed_at` | datetime2(0) | NULL |  |  |  | When Part II was saved (it may have no checked statement). |
| `other_challenge` | varchar(300) | NULL |  |  |  | Part II "Others" answer for challenges. |
| `other_strategy` | varchar(300) | NULL |  |  |  | Part II "Others" answer for strategies. |
| `grades_confirmed` | bit | NOT NULL | DF | `((0))` |  | Part IV box: grades were copied from the official grade record. |
| `is_demo` | bit | NOT NULL | DF | `((0))` |  | 1 for synthetic demo respondents; never part of the study. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_respondents` | PRIMARY KEY | respondent_uuid |  |
| `fk_respondents_account` | FOREIGN KEY | account_id | `REFERENCES accounts (account_id) ON DELETE CASCADE` |
| `uq_respondents_account` | UNIQUE | account_id |  |
| `chk_respondents_consent` | CHECK |  | `([consent_eligible]=(1) AND [consent_participate]=(1))` |
| `chk_respondents_job` | CHECK | current_job_pathway | `([current_job_pathway] IS NULL OR ([current_job_pathway]='not_working' OR [current_job_pathway]='non_it' OR [current_job_pathway]='other_it' OR [current_job_pathway]='DA' OR [current_job_pathway]='SA' OR [current_job_pathway]='TS' OR [current_job_pathway]='SD'))` |
| `chk_respondents_job_grp` | CHECK |  | `([current_job_pathway] IS NULL OR [respondent_status]='fresh_graduate')` |
| `chk_respondents_month` | CHECK | grad_month | `([grad_month] IS NULL OR [grad_month]>=(1) AND [grad_month]<=(12))` |
| `chk_respondents_status` | CHECK | respondent_status | `([respondent_status] IS NULL OR ([respondent_status]='fresh_graduate' OR [respondent_status]='graduating'))` |
| `chk_respondents_year` | CHECK | grad_year | `([grad_year] IS NULL OR [grad_year]>=(2020) AND [grad_year]<=(2035))` |
| `df_respondents_confirmed` | DEFAULT | grades_confirmed | `((0))` |
| `df_respondents_consent` | DEFAULT | consented_at | `(sysutcdatetime())` |
| `df_respondents_demo` | DEFAULT | is_demo | `((0))` |
| `df_respondents_expert` | DEFAULT | consent_expert_review | `((0))` |
| `df_respondents_uuid` | DEFAULT | respondent_uuid | `(newid())` |

### self_ratings

Part III self-ratings A_i (1-5) for the 22 competencies.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, FK |  | `respondents.respondent_uuid` | The respondent. |
| `competency_id` | smallint | NOT NULL | PK, FK |  | `competencies.competency_id` | The competency. |
| `rating` | smallint | NOT NULL | FK, CK |  | `proficiency_scale.level` | Self-rating A_i 1-5 (FK to proficiency_scale). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_self_ratings` | PRIMARY KEY | respondent_uuid, competency_id |  |
| `fk_sr_competency` | FOREIGN KEY | competency_id | `REFERENCES competencies (competency_id) ON DELETE NO ACTION` |
| `fk_sr_level` | FOREIGN KEY | rating | `REFERENCES proficiency_scale (level) ON DELETE NO ACTION` |
| `fk_sr_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE CASCADE` |
| `chk_sr_rating` | CHECK | rating | `([rating]>=(1) AND [rating]<=(5))` |

### sus_responses

Part V answers (1-5), allowed only after the results were viewed.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `respondent_uuid` | uniqueidentifier | NOT NULL | PK, FK |  | `respondents.respondent_uuid` | The respondent. |
| `item_no` | smallint | NOT NULL | PK, FK |  | `sus_items.item_no` | The Part V item. |
| `response` | smallint | NOT NULL | CK |  |  | Answer 1 (strongly disagree) to 5 (strongly agree). |
| `answered_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When it was saved (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_sus_responses` | PRIMARY KEY | respondent_uuid, item_no |  |
| `fk_sus_item` | FOREIGN KEY | item_no | `REFERENCES sus_items (item_no) ON DELETE NO ACTION` |
| `fk_sus_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE CASCADE` |
| `chk_sus_response` | CHECK | response | `([response]>=(1) AND [response]<=(5))` |
| `df_sus_answered` | DEFAULT | answered_at | `(sysutcdatetime())` |

### expert_block_assignments

Expert e rates blocks e, e+1, e+2 (cyclic), Questionnaire C Section 5.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `expert_code` | varchar(3) | NOT NULL | PK, FK |  | `experts.expert_code` | The expert (E01 ...). |
| `block_no` | smallint | NOT NULL | PK, CK |  |  | A block of profiles the expert rates (blocks e, e+1, e+2). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_expert_block_assignments` | PRIMARY KEY | expert_code, block_no |  |
| `fk_eba_expert` | FOREIGN KEY | expert_code | `REFERENCES experts (expert_code) ON DELETE NO ACTION` |
| `chk_eba_block` | CHECK | block_no | `([block_no]>=(1) AND [block_no]<=(8))` |

### expert_ratings

Blind readiness ratings (Table 3.4) of each assigned profile for the four pathways.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `profile_code` | char(3) | NOT NULL | PK, FK |  | `validation_profiles.profile_code` | The validation profile (P01-P30). |
| `expert_code` | varchar(3) | NOT NULL | PK, FK |  | `experts.expert_code` | The expert who rated it. |
| `pathway_id` | smallint | NOT NULL | PK, FK |  | `pathways.pathway_id` | The pathway rated. |
| `rating` | smallint | NOT NULL | CK |  |  | Readiness rating 1-5 (Table 3.4). |
| `recorded_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the researchers entered the grading row (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_expert_ratings` | PRIMARY KEY | profile_code, expert_code, pathway_id |  |
| `fk_er_expert` | FOREIGN KEY | expert_code | `REFERENCES experts (expert_code) ON DELETE NO ACTION` |
| `fk_er_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `fk_er_profile` | FOREIGN KEY | profile_code | `REFERENCES validation_profiles (profile_code) ON DELETE CASCADE` |
| `chk_er_rating` | CHECK | rating | `([rating]>=(1) AND [rating]<=(5))` |
| `df_er_recorded` | DEFAULT | recorded_at | `(sysutcdatetime())` |

### experts

Field experts who passed the Questionnaire B screening and signed consent and confidentiality.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `expert_code` | varchar(3) | NOT NULL | PK, CK |  |  | Code of the expert (E01 ...); no names are stored. |
| `has_bsit` | bit | NOT NULL |  |  |  | Screening: holds a BSIT degree. |
| `experience_band` | varchar(5) | NOT NULL | CK |  |  | Screening: years of IT experience band (3-5, 6-10, 10+). |
| `pathway_id` | smallint | NOT NULL | FK |  | `pathways.pathway_id` | Pathway the expert currently works in. |
| `job_title` | varchar(100) | NOT NULL |  |  |  | Current job title (no employer is stored). |
| `has_conflict` | bit | NOT NULL | DF | `((0))` |  | Screening: has a conflict of interest (must be 0). |
| `consent_signed` | bit | NOT NULL | DF | `((0))` |  | Signed the informed consent of Questionnaire B. |
| `confidentiality_signed` | bit | NOT NULL | DF | `((0))` |  | Signed the confidentiality undertaking. |
| `status` | varchar(10) | NOT NULL | CK, DF | `('active')` |  | active, withdrawn or replaced. |
| `replaces_expert` | varchar(3) | NULL | FK |  | `experts.expert_code` | The expert this one replaces after a dropout (recursive FK). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_experts` | PRIMARY KEY | expert_code |  |
| `fk_experts_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `fk_experts_replaces` | FOREIGN KEY | replaces_expert | `REFERENCES experts (expert_code) ON DELETE NO ACTION` |
| `chk_experts_band` | CHECK | experience_band | `([experience_band]='10+' OR [experience_band]='6-10' OR [experience_band]='3-5')` |
| `chk_experts_code` | CHECK | expert_code | `([expert_code] like 'E[1-9]' OR [expert_code] like 'E[1-9][0-9]')` |
| `chk_experts_eligible` | CHECK |  | `([has_bsit]=(1) AND [has_conflict]=(0) AND [consent_signed]=(1) AND [confidentiality_signed]=(1))` |
| `chk_experts_self` | CHECK |  | `([replaces_expert] IS NULL OR [replaces_expert]<>[expert_code])` |
| `chk_experts_status` | CHECK | status | `([status]='withdrawn' OR [status]='active')` |
| `df_experts_confid` | DEFAULT | confidentiality_signed | `((0))` |
| `df_experts_conflict` | DEFAULT | has_conflict | `((0))` |
| `df_experts_consent` | DEFAULT | consent_signed | `((0))` |
| `df_experts_status` | DEFAULT | status | `('active')` |

### validation_profiles

Key file linking P01-P30 to the respondent UUID and block. Researchers only.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `profile_code` | char(3) | NOT NULL | PK, CK |  |  | P01-P30, assigned in random order. |
| `selection_id` | int | NOT NULL | FK |  | `validation_selections.selection_id` | The selection that drew the profile. |
| `respondent_uuid` | uniqueidentifier | NOT NULL | FK, UQ |  | `respondents.respondent_uuid` | Key-file link to the respondent; researchers only, never on a card. |
| `block_no` | smallint | NOT NULL | CK, DF | `((1))` |  | Block of the block plan the profile belongs to. |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_validation_profiles` | PRIMARY KEY | profile_code |  |
| `fk_vp_respondent` | FOREIGN KEY | respondent_uuid | `REFERENCES respondents (respondent_uuid) ON DELETE NO ACTION` |
| `fk_vp_selection` | FOREIGN KEY | selection_id | `REFERENCES validation_selections (selection_id) ON DELETE CASCADE` |
| `uq_validation_profiles` | UNIQUE | respondent_uuid |  |
| `chk_vp_block` | CHECK | block_no | `([block_no]>=(1) AND [block_no]<=(8))` |
| `chk_vp_code` | CHECK | profile_code | `([profile_code] like 'P0[1-9]' OR [profile_code] like 'P[12][0-9]' OR [profile_code]='P30')` |
| `df_vp_block` | DEFAULT | block_no | `((1))` |

### validation_selections

The random selection of the 30 profiles: seed, panel size and number of code draws.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `selection_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `seed` | int | NOT NULL |  |  |  | Recorded random seed of the selection. |
| `panel_size` | smallint | NOT NULL | CK |  |  | Number of experts (5-8). |
| `code_draws` | smallint | NOT NULL | DF | `((1))` |  | Draws needed until every block mixed both groups. |
| `selected_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the selection was made (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_validation_selections` | PRIMARY KEY | selection_id |  |
| `chk_vs_panel` | CHECK | panel_size | `([panel_size]>=(5) AND [panel_size]<=(8))` |
| `df_vs_draws` | DEFAULT | code_draws | `((1))` |
| `df_vs_selected` | DEFAULT | selected_at | `(sysutcdatetime())` |

### audit_log

Who-did-what trail written by the stored procedures and triggers (no personal data).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `log_id` | bigint | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `table_name` | varchar(60) | NOT NULL |  |  |  | Table changed by a procedure or trigger. |
| `action` | varchar(10) | NOT NULL | CK |  |  | INSERT, UPDATE or DELETE. |
| `row_key` | varchar(200) | NOT NULL |  |  |  | Key of the changed row (no personal data). |
| `logged_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the change happened (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_audit_log` | PRIMARY KEY | log_id |  |
| `chk_audit_action` | CHECK | action | `([action]='EXEC' OR [action]='DELETE' OR [action]='UPDATE' OR [action]='INSERT')` |
| `df_audit_logged` | DEFAULT | logged_at | `(sysutcdatetime())` |

### consultation_requests

GrowTern feature outside the study: consultation requests to the listed practitioners. Not linked to answers or scores; not used in the analysis.

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `request_id` | int | NOT NULL | PK, ID |  |  | Surrogate key (identity). |
| `account_id` | int | NOT NULL | FK |  | `accounts.account_id` | The account that sent the request (deleted with the account). |
| `expert_ref` | varchar(40) | NOT NULL | CK |  |  | Id of the listed practitioner (src/data/experts.ts), e.g. sd-paolo-reyes. |
| `pathway_id` | smallint | NOT NULL | FK |  | `pathways.pathway_id` | Pathway of the practitioner. |
| `preferred_mode` | varchar(10) | NOT NULL | CK |  |  | Online or In-person. |
| `message` | nvarchar(2000) | NOT NULL | CK |  |  | What the user wants to discuss (10-2000 characters). |
| `status` | varchar(10) | NOT NULL | CK, DF | `('pending')` |  | pending, accepted, declined or completed. |
| `created_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the request was sent (UTC). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_consultation_requests` | PRIMARY KEY | request_id |  |
| `fk_cr_account` | FOREIGN KEY | account_id | `REFERENCES accounts (account_id) ON DELETE CASCADE` |
| `fk_cr_pathway` | FOREIGN KEY | pathway_id | `REFERENCES pathways (pathway_id) ON DELETE NO ACTION` |
| `chk_cr_expert` | CHECK | expert_ref | `([expert_ref] like '[a-z][a-z]-%' AND NOT [expert_ref] like '% %')` |
| `chk_cr_message` | CHECK | message | `(len([message])>=(10) AND len([message])<=(2000))` |
| `chk_cr_mode` | CHECK | preferred_mode | `([preferred_mode]='In-person' OR [preferred_mode]='Online')` |
| `chk_cr_status` | CHECK | status | `([status]='completed' OR [status]='declined' OR [status]='accepted' OR [status]='pending')` |
| `df_cr_created` | DEFAULT | created_at | `(sysutcdatetime())` |
| `df_cr_status` | DEFAULT | status | `('pending')` |

### web_sessions

Sign-in sessions of the web app (hash of the cookie, data, expiry); kept in the database so the app works on hosts with several short-lived copies (Vercel functions).

| Column | Data type | Null | Keys | Default | References | Description |
|---|---|---|---|---|---|---|
| `session_hash` | binary(32) | NOT NULL | PK |  |  | SHA-256 hash of the session cookie; the cookie value itself is never stored. |
| `session_data` | nvarchar(MAX) | NOT NULL | DF | `(N'')` |  | Session contents as JSON (the signed-in account id). |
| `created_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | When the session started (UTC). |
| `last_seen_at` | datetime2(0) | NOT NULL | DF | `(sysutcdatetime())` |  | Last request of the session (UTC). |
| `expires_at` | datetime2(0) | NOT NULL |  |  |  | The session ends after this time (SESSION_LIFETIME seconds of inactivity, default 2 hours). |

| Constraint | Type | Column(s) | Definition |
|---|---|---|---|
| `pk_web_sessions` | PRIMARY KEY | session_hash |  |
| `chk_web_sessions_times` | CHECK |  | `([expires_at]>[created_at] AND [last_seen_at]>=[created_at])` |
| `df_web_sessions_created` | DEFAULT | created_at | `(sysutcdatetime())` |
| `df_web_sessions_data` | DEFAULT | session_data | `(N'')` |
| `df_web_sessions_seen` | DEFAULT | last_seen_at | `(sysutcdatetime())` |

## 4. Relationships

| Parent (one) | Child (many) | Foreign key | Type | Cardinality | On delete |
|---|---|---|---|---|---|
| `accounts` (account_id) | `consultation_requests` | `fk_cr_account` (account_id) | one-to-many | 1 : 0..N | CASCADE |
| `accounts` (account_id) | `respondents` | `fk_respondents_account` (account_id) | one-to-one | 1 : 0..1 | CASCADE |
| `assessments` (assessment_id) | `assessment_competency_scores` | `fk_acs_assessment` (assessment_id) | one-to-many | 1 : 0..N | CASCADE |
| `assessments` (assessment_id) | `assessment_pathway_scores` | `fk_aps_assessment` (assessment_id) | one-to-many | 1 : 0..N | CASCADE |
| `bootstrap_runs` (run_id) | `bootstrap_pathway_stability` | `fk_bps_run` (run_id) | one-to-many | 1 : 0..N | CASCADE |
| `bootstrap_runs` (run_id) | `bootstrap_profile_stability` | `fk_bprs_run` (run_id) | one-to-many | 1 : 0..N | CASCADE |
| `bootstrap_runs` (run_id) | `bootstrap_weights` | `fk_bw_run` (run_id) | one-to-many | 1 : 0..N | CASCADE |
| `coders` (coder_id) | `posting_codes` | `fk_posting_codes_coder` (coder_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `assessment_competency_scores` | `fk_acs_competency` (competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `bootstrap_pathway_stability` | `fk_bps_comp` (top_competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `bootstrap_weights` | `fk_bw_comp` (competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `competency_level_descriptions` | `fk_cld_competency` (competency_id) | one-to-many | 1 : 0..N | CASCADE |
| `competencies` (competency_id) | `course_competency_map` | `fk_ccm_competency` (competency_id) | one-to-many | 1 : 0..N | CASCADE |
| `competencies` (competency_id) | `learning_resources` | `fk_lr_competency` (competency_id) | one-to-many | 1 : 0..N | CASCADE |
| `competencies` (competency_id) | `model_matrix_cells` | `fk_mmc_col` (col_competency) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `model_matrix_cells` | `fk_mmc_row` (row_competency) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `model_weights` | `fk_mw_competency` (competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `posting_codes` | `fk_posting_codes_comp` (competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `competencies` (competency_id) | `self_ratings` | `fk_sr_competency` (competency_id) | one-to-many | 1 : 0..N | NO ACTION |
| `courses` (course_id) | `course_competency_map` | `fk_ccm_course` (course_id) | one-to-many | 1 : 0..N | CASCADE |
| `courses` (course_id) | `course_grades` | `fk_cg_course` (course_id) | one-to-many | 1 : 0..N | NO ACTION |
| `experts` (expert_code) | `expert_block_assignments` | `fk_eba_expert` (expert_code) | one-to-many | 1 : 0..N | NO ACTION |
| `experts` (expert_code) | `expert_ratings` | `fk_er_expert` (expert_code) | one-to-many | 1 : 0..N | NO ACTION |
| `experts` (expert_code) | `experts` | `fk_experts_replaces` (replaces_expert) | recursive (self) | 0..1 : 0..N | NO ACTION |
| `grade_conversion` (pup_grade) | `course_grades` | `fk_cg_grade` (pup_grade) | one-to-many | 0..1 : 0..N | NO ACTION |
| `job_portals` (portal_id) | `job_postings` | `fk_job_postings_portal` (portal_id) | one-to-many | 1 : 0..N | NO ACTION |
| `job_postings` (posting_id) | `posting_codes` | `fk_posting_codes_posting` (posting_id) | one-to-many | 1 : 0..N | CASCADE |
| `job_postings` (posting_id) | `posting_extra_skills` | `fk_pes_posting` (posting_id) | one-to-many | 1 : 0..N | CASCADE |
| `model_versions` (model_id) | `assessments` | `fk_assessments_model` (model_id) | one-to-many | 1 : 0..N | NO ACTION |
| `model_versions` (model_id) | `bootstrap_runs` | `fk_br_model` (model_id) | one-to-many | 1 : 0..N | CASCADE |
| `model_versions` (model_id) | `model_matrix_cells` | `fk_mmc_model` (model_id) | one-to-many | 1 : 0..N | CASCADE |
| `model_versions` (model_id) | `model_pathway_stats` | `fk_mps_model` (model_id) | one-to-many | 1 : 0..N | CASCADE |
| `model_versions` (model_id) | `model_weights` | `fk_mw_model` (model_id) | one-to-many | 1 : 0..N | CASCADE |
| `pathways` (pathway_id) | `assessment_pathway_scores` | `fk_aps_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `assessments` | `fk_assessments_top` (top_pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `bootstrap_pathway_stability` | `fk_bps_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `competencies` | `fk_competencies_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `consultation_requests` | `fk_cr_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `expert_ratings` | `fk_er_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `experts` | `fk_experts_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `job_postings` | `fk_job_postings_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `pathways` (pathway_id) | `model_pathway_stats` | `fk_mps_pathway` (pathway_id) | one-to-many | 1 : 0..N | NO ACTION |
| `proficiency_scale` (level) | `competency_level_descriptions` | `fk_cld_level` (level) | one-to-many | 1 : 0..N | NO ACTION |
| `proficiency_scale` (level) | `self_ratings` | `fk_sr_level` (rating) | one-to-many | 1 : 0..N | NO ACTION |
| `respondents` (respondent_uuid) | `assessments` | `fk_assessments_resp` (respondent_uuid) | one-to-one | 1 : 0..1 | CASCADE |
| `respondents` (respondent_uuid) | `bootstrap_profile_stability` | `fk_bprs_respondent` (respondent_uuid) | one-to-many | 1 : 0..N | NO ACTION |
| `respondents` (respondent_uuid) | `course_grades` | `fk_cg_respondent` (respondent_uuid) | one-to-many | 1 : 0..N | CASCADE |
| `respondents` (respondent_uuid) | `respondent_survey_checks` | `fk_rsc_respondent` (respondent_uuid) | one-to-many | 1 : 0..N | CASCADE |
| `respondents` (respondent_uuid) | `self_ratings` | `fk_sr_respondent` (respondent_uuid) | one-to-many | 1 : 0..N | CASCADE |
| `respondents` (respondent_uuid) | `sus_responses` | `fk_sus_respondent` (respondent_uuid) | one-to-many | 1 : 0..N | CASCADE |
| `respondents` (respondent_uuid) | `validation_profiles` | `fk_vp_respondent` (respondent_uuid) | one-to-one | 1 : 0..1 | NO ACTION |
| `survey_items` (item_code) | `respondent_survey_checks` | `fk_rsc_item` (item_code) | one-to-many | 1 : 0..N | NO ACTION |
| `sus_items` (item_no) | `sus_responses` | `fk_sus_item` (item_no) | one-to-many | 1 : 0..N | NO ACTION |
| `validation_profiles` (profile_code) | `expert_ratings` | `fk_er_profile` (profile_code) | one-to-many | 1 : 0..N | CASCADE |
| `validation_selections` (selection_id) | `validation_profiles` | `fk_vp_selection` (selection_id) | one-to-many | 1 : 0..N | CASCADE |

## 5. Views

| View | What it returns |
|---|---|
| `vw_account_login` | Account lookup for sign-in; the hash is compared in the web app. |
| `vw_account_session` | Signed-in account (no password hash) for the menu and role checks. |
| `vw_accuracy_by_group` | Mean / median rho and top-1 agreement by respondent group (descriptive). |
| `vw_accuracy_summary` | Ho1 Wilcoxon test (Pratt), median / mean rho, top-1 agreement, pass marks, level of accuracy. |
| `vw_active_model` | The active weight model. |
| `vw_active_model_weights` | Weights and required levels of the active model. |
| `vw_assessment_scores` | A, G, C, R and AHP weight of each competency of a submission. |
| `vw_block_plan` | Blocks with their profile codes, group mix and experts. |
| `vw_bootstrap_latest` | Latest bootstrap run of each model. |
| `vw_bootstrap_profile_summary` | Mean and lowest top-pathway keep rate of the validation profiles. |
| `vw_bootstrap_runs` | Bootstrap runs with resamples and seed. |
| `vw_bootstrap_summary` | Bootstrap 95% intervals and top-competency stability. |
| `vw_coder_agreement` | Percent agreement, Cohen's kappa and linear weighted kappa per pathway and overall. |
| `vw_coder_pairs` | Posting-competency pairs coded by both coders. |
| `vw_coders` | Coders and their roles. |
| `vw_collection_readiness` | Checklist of what must be true before data collection starts (Section 3.5 Phase 1). |
| `vw_competency_catalog` | Competencies with pathway and mapped courses. |
| `vw_competency_list_check` | Share of postings listing each competency (competency-list check). |
| `vw_complete_respondents` | Respondents with complete data (Parts I to V and results viewed). |
| `vw_course_map` | Table 3.3 as printed in Part IV. |
| `vw_dd_columns` | DDR: every column with data type, nullability, keys, default, reference and description. |
| `vw_dd_constraints` | DDR: every PRIMARY KEY, FOREIGN KEY, UNIQUE, DEFAULT and CHECK constraint with its definition. |
| `vw_dd_relationships` | LMR: every relationship with parent, child, type, cardinality and delete rule. |
| `vw_dd_routines` | DDR: stored procedures and functions with parameters and description. |
| `vw_dd_source` | Source code of every procedure, function, view and trigger. |
| `vw_dd_summary` | Object counts for the rubric (constraints, relationships, procedures, views). |
| `vw_dd_tables` | DDR: tables with module, description, columns and rows. |
| `vw_dd_triggers` | DDR: triggers with table, events and rule. |
| `vw_dd_views` | DDR: views with description. |
| `vw_demo_flag` | 1 while demo or sample records exist (shows the DEMO banner). |
| `vw_expert_assignments` | Which active expert rates which profile, and whether the row was returned. |
| `vw_expert_icc` | ICC(1,k) per pathway (agreement among experts). |
| `vw_expert_kendall_w` | Kendall's W of the three experts within each profile. |
| `vw_expert_kendall_w_median` | Median Kendall's W across profiles. |
| `vw_expert_list` | Experts with pathway code and number. |
| `vw_expert_means` | Mean expert rating per profile and pathway. |
| `vw_expert_ranks` | Expert ranks from the means compared at two decimals, ties averaged. |
| `vw_export_sus` | CSV export of SUS scores for the statistical software. |
| `vw_export_validation` | CSV export of per-profile results for the statistical software. |
| `vw_extra_skill_review` | Outside skills listed in at least a quarter of a pathway's postings. |
| `vw_friedman` | Ho2 Friedman test with tie correction, Kendall's W and p. |
| `vw_gap_resources` | Learning resources linked to the top gaps. |
| `vw_grade_weight_sensitivity` | Share of respondents whose top pathway changes with grade weight 30% / 70%. |
| `vw_grading_rows` | Grading rows entered, one per profile and expert. |
| `vw_item11_summary` | Problem 4.2: distribution, mean and SD of item 11. |
| `vw_latest_selection` | The latest validation selection (seed, panel size, draws). |
| `vw_level_agreement` | Agreement of the stated levels between the two coders. |
| `vw_level_descriptions` | Five level descriptions of each competency. |
| `vw_method_ranks` | Scores and average ranks of the four pathways per assessment and method. |
| `vw_method_rho` | Spearman rho per profile and method (Pearson correlation of ranks). |
| `vw_model_consistency` | lambda_max, CI, RI and CR per pathway; flags pathways below 30 postings. |
| `vw_model_matrix` | Pairwise matrix cells with Saaty labels (e.g. 3 or 1/3). |
| `vw_model_weights` | Weights and required levels of every model with names and rank. |
| `vw_models` | Weight models and whether any is locked. |
| `vw_my_assessment` | A respondent's submission with the recommended pathway. |
| `vw_my_consultation_requests` | A user's consultation requests with the pathway code. |
| `vw_my_grades` | A respondent's Part IV course results. |
| `vw_my_self_ratings` | A respondent's Part III self-ratings by competency code. |
| `vw_my_survey_checks` | Part II statements checked by a respondent. |
| `vw_my_sus_responses` | Part V answers of a respondent. |
| `vw_posthoc_wilcoxon` | Post-hoc Wilcoxon signed-rank tests with Bonferroni alpha 0.0167. |
| `vw_posting_counts` | Included / excluded postings per pathway against the minimum 30 and target 38; BPO one-third rule. |
| `vw_posting_effective_levels` | Primary-coder codes with the effective level (stated, else 3 required / 2 preferred). |
| `vw_posting_frequency` | F(i), postings listing i, share s_i and L_post per competency. |
| `vw_posting_list` | Postings with portal, status and primary codes. |
| `vw_posting_portals` | Included postings per portal and pathway. |
| `vw_proficiency_scale` | Table 3.1 scale for the Part III page and profile cards. |
| `vw_profile_agreement` | Per-profile Spearman rho for AHP, DR, EW and the input baselines; top-1 credit. |
| `vw_profile_card_grades` | Anonymized profile card, grades part (Questionnaire C Section 2). |
| `vw_profile_card_ratings` | Anonymized profile card, self-ratings part. |
| `vw_profile_graduation` | Complete respondents by graduation year and month. |
| `vw_profile_job` | Fresh graduates by current job pathway. |
| `vw_profile_status` | Complete respondents by status (count and percent). |
| `vw_rank_pairs` | Expert rank and system rank of each pathway per profile and method. |
| `vw_readiness_ranking` | Readiness ranking with match score and requirement fit score (AHP). |
| `vw_realworld_check` | BSIT Fresh Graduates whose job pathway equals the top-1 / top-2 pathway. |
| `vw_requirement_fit_summary` | Mean and range of RF_p per pathway. |
| `vw_resource_coverage` | Active and unverified resources per competency; checks the 2-to-3 rule. |
| `vw_resource_list` | Learning resources with their competency code. |
| `vw_resource_totals` | Competencies meeting the 2-3 resource rule and unverified links. |
| `vw_respondent_list` | Respondent progress list with a shortened UUID. |
| `vw_respondent_progress` | Completion of consent and Parts I to V per respondent. |
| `vw_respondent_record` | The signed-in respondent's own record (consent, Part I, Part II "Others"). |
| `vw_sample_status` | Complete responses against N >= 50 and at least 15 BSIT Fresh Graduates. |
| `vw_security_status` | Encryption at rest (TDE), connection encryption (TLS) and the web app's permissions. |
| `vw_straightline_flags` | Responses with the same self-rating on all 22 items (flagged, kept). |
| `vw_survey_frequency` | Problems 1 and 2: frequency, percentage and rank of each Part II item, overall and by group. |
| `vw_survey_items` | Part II statements. |
| `vw_survey_others` | Answers written in the Part II "Others" rows. |
| `vw_sus_items` | Part V statements. |
| `vw_sus_normality` | Shapiro-Wilk W and p of the SUS scores, pooled and by group (Section 3.6.11). |
| `vw_sus_scores` | SUS score (0-100) and item 11 per respondent. |
| `vw_sus_summary` | Ho3: mean, SD, 95% CI, one-sample t against 68, one-tailed p and Cohen's d, pooled and by group. |
| `vw_top_gaps` | The three largest weighted gaps per pathway. |
| `vw_top1` | Top-1 agreement credit per profile and method (ties 1/t). |
| `vw_top1_kappa` | Cohen's kappa between the system and expert top-1 pathways. |
| `vw_validation_pool` | Respondents eligible for the 30 validation profiles. |
| `vw_validation_pool_counts` | Eligible validation profiles per group. |
| `vw_validation_profile_codes` | Profile codes and blocks, without the link to the respondent. |
| `vw_validation_status` | Profiles selected, active experts and grading rows returned. |
| `vw_wilcoxon` | Wilcoxon signed-rank test (Pratt zeros, tie correction): W+, W-, z, p, r. |
| `vw_wilcoxon_input` | Series tested with the Wilcoxon signed-rank test (Ho1, Ho2 post-hoc, SUS). |

## 6. Stored procedures and functions

Explanations: `docs/STORED_PROCEDURES.md`.

| Name | Type | Parameters | What it does |
|---|---|---|---|
| `sp_activate_model` | STORED PROCEDURE | `@model_id int` | Makes one model the one the scoring engine reads. |
| `sp_add_posting` | STORED PROCEDURE | `@ref varchar, @pathway_code char, @portal varchar, @title varchar, @title_keyword varchar, @entry_rule varchar, @employer varchar, @city varchar, @access_date date, @posting_date date, @saved_file varchar, @is_bpo bit, @is_sample bit, @p_posting_id int OUTPUT, @silent bit` | Saves one job posting from the Extraction Sheet and creates its code-0 rows (Section 3.5 Step 1). |
| `sp_assert_editable` | STORED PROCEDURE | `@uuid uniqueidentifier` | Guard: the respondent exists and has not submitted Part IV. |
| `sp_audit` | STORED PROCEDURE | `@table varchar, @action varchar, @key varchar` | Writes one row to audit_log; called by the other procedures and triggers. |
| `sp_build_block_plan` | STORED PROCEDURE | `@panel_size int` | Builds the block plan for 5-8 experts; expert e rates blocks e, e+1, e+2. |
| `sp_build_model` | STORED PROCEDURE | `@notes varchar, @activate bit, @p_model_id int OUTPUT, @silent bit` | Turns the coded postings into stored weights, Consistency Ratios and required levels (Sections 3.6.1-3.6.7). |
| `sp_code_posting` | STORED PROCEDURE | `@posting_id int, @coder_id smallint, @codes nvarchar` | Records one coder's 2/1/0 codes and stated levels for a posting (JSON input, MERGE). |
| `sp_compute_ahp` | STORED PROCEDURE | `—` | AHP arithmetic, set-based: matrix from F(i) (Table 3.6), weights by column normalisation and row averages, lambda_max, CI, CR. |
| `sp_exclude_posting` | STORED PROCEDURE | `@posting_id int, @reason varchar` | Marks a posting as excluded with the required reason. |
| `sp_give_consent` | STORED PROCEDURE | `@account_id int, @eligible bit, @participate bit, @expert_review bit, @p_uuid uniqueidentifier OUTPUT, @silent bit` | Records the consent boxes and creates the respondent under a random UUID. |
| `sp_lock_model` | STORED PROCEDURE | `—` | Locks the active model; called automatically at the first submission. |
| `sp_mark_results_viewed` | STORED PROCEDURE | `@uuid uniqueidentifier` | Stamps when the results page was opened (unlocks Part V). |
| `sp_purge_study_data` | STORED PROCEDURE | `@confirm varchar` | End-of-study deletion of every respondent record (needs a confirmation text). |
| `sp_record_expert_rating` | STORED PROCEDURE | `@profile char, @expert varchar, @sd smallint, @ts smallint, @sa smallint, @da smallint` | Saves one grading row (four ratings) for an assigned profile. |
| `sp_record_login` | STORED PROCEDURE | `@account_id int` | Stamps the last sign-in time. |
| `sp_register_account` | STORED PROCEDURE | `@email varchar, @display_name varchar, @password_hash varchar, @role varchar, @p_account_id int OUTPUT, @silent bit` | Creates an account (e-mail in lower case, bcrypt hash from the web app). |
| `sp_register_expert` | STORED PROCEDURE | `@code varchar, @has_bsit bit, @experience_band varchar, @pathway_code char, @job_title varchar, @has_conflict bit, @consent bit, @confidentiality bit, @replaces varchar` | Registers an expert who passed the Questionnaire B screening. |
| `sp_replace_expert` | STORED PROCEDURE | `@old varchar, @new varchar, @has_bsit bit, @experience_band varchar, @pathway_code char, @job_title varchar, @has_conflict bit, @consent bit, @confidentiality bit` | Registers a replacement expert who takes over the same blocks. |
| `sp_request_consultation` | STORED PROCEDURE | `@account_id int, @expert_ref varchar, @pathway_code char, @preferred_mode varchar, @message nvarchar, @p_request_id int OUTPUT, @silent bit` | Saves a consultation request to a listed practitioner (up to five a day per account). |
| `sp_run_bootstrap` | STORED PROCEDURE | `@model_id int, @resamples int, @seed int, @p_run_id int OUTPUT, @silent bit` | Weight stability: 1,000 seeded resamples of the postings, percentile intervals and top-keep rates (Section 3.6.4). |
| `sp_save_demographics` | STORED PROCEDURE | `@uuid uniqueidentifier, @status varchar, @grad_month smallint, @grad_year smallint, @job_pathway varchar` | Saves Part I (status, graduation month and year, job pathway for fresh graduates). |
| `sp_save_grades` | STORED PROCEDURE | `@uuid uniqueidentifier, @grades nvarchar, @confirmed bit` | Saves the 17 Part IV course results (JSON input) and the confirmation box. |
| `sp_save_self_ratings` | STORED PROCEDURE | `@uuid uniqueidentifier, @ratings nvarchar` | Saves the 22 Part III self-ratings (JSON input). |
| `sp_save_survey` | STORED PROCEDURE | `@uuid uniqueidentifier, @items varchar, @other_challenge varchar, @other_strategy varchar` | Saves Part II checks (comma-separated codes) and the two "Others" answers. |
| `sp_save_sus` | STORED PROCEDURE | `@uuid uniqueidentifier, @responses nvarchar` | Saves the 11 Part V answers; refused before the results were viewed. |
| `sp_select_validation_profiles` | STORED PROCEDURE | `@seed int, @panel_size int, @use_demo bit, @p_selection_id int OUTPUT, @silent bit` | Seeded random selection of the 30 profiles, codes P01-P30, and the block plan (Questionnaire C Section 1). |
| `sp_session_destroy` | STORED PROCEDURE | `@session_id varchar` | Deletes a session at sign-out or when the session id changes. |
| `sp_session_gc` | STORED PROCEDURE | `—` | Deletes expired sessions and returns how many were removed. |
| `sp_session_read` | STORED PROCEDURE | `@session_id varchar` | Returns the data of a valid, unexpired session (web-app sign-in). |
| `sp_session_write` | STORED PROCEDURE | `@session_id varchar, @session_data nvarchar, @lifetime_seconds int` | Saves a session and extends its lifetime (MERGE on the cookie hash). |
| `sp_set_framework_level` | STORED PROCEDURE | `@code char, @level smallint, @source varchar` | Stores L_fw (2-4) and its source for a competency; refused once the model is locked. |
| `sp_submit_assessment` | STORED PROCEDURE | `@uuid uniqueidentifier, @p_assessment_id int OUTPUT, @silent bit` | The scoring engine (Section 3.6.6): A, G, C, R, deficits, gaps, S_p for AHP/DR/EW and variants, RF_p, recommendation. |
| `sp_verify_resource` | STORED PROCEDURE | `@resource_id int, @checked_on date, @active bit` | Records the date a learning resource was verified, or retires it. |
| `sp_withdraw_respondent` | STORED PROCEDURE | `@uuid uniqueidentifier` | Right to withdraw: deletes the respondent and, through cascades, every answer and score. |
| `sp_purge_demo_data` | STORED PROCEDURE | `—` | Removes every demo record and sample posting before real data collection. |
| `sp_seed_demo_respondents` | STORED PROCEDURE | `@n int, @seed int` | Demo only: creates flagged synthetic respondents. |
| `sp_seed_demo_validation` | STORED PROCEDURE | `@seed int` | Demo only: creates sample experts, a selection and ratings. |
| `sp_seed_sample_postings` | STORED PROCEDURE | `@per_pathway int, @seed int` | Demo only: creates flagged sample postings for the defense. |
| `fn_active_model` | SCALAR FUNCTION | `—` | Id of the active weight model. |
| `fn_dd_property` | SCALAR FUNCTION | `@major_id int, @minor_id int, @name sysname` | Reads an extended property (MS_Description, Module) of an object or column. |
| `fn_f_cdf` | SCALAR FUNCTION | `@x float, @d1 float, @d2 float` | F cumulative distribution. |
| `fn_f_quantile` | SCALAR FUNCTION | `@prob float, @d1 float, @d2 float` | F quantile (95% confidence interval of ICC(1,k)). |
| `fn_incomplete_beta` | SCALAR FUNCTION | `@px float, @pa float, @pb float` | Regularised incomplete beta (helper for the t and F distributions). |
| `fn_lgamma` | SCALAR FUNCTION | `@x float` | Log gamma (helper for the t and F distributions). |
| `fn_normal_cdf` | SCALAR FUNCTION | `@z float` | Standard normal cumulative distribution. |
| `fn_normal_quantile` | SCALAR FUNCTION | `@p float` | Inverse standard normal distribution (Shapiro-Wilk coefficients). |
| `fn_pairwise_entry` | SCALAR FUNCTION | `@fi int, @fj int` | a_ij from F(i) and F(j): Saaty(r) when r >= 1, otherwise 1/Saaty(1/r). |
| `fn_required_level` | SCALAR FUNCTION | `@l_post smallint, @l_fw smallint, @n_listing int` | R_i,p from L_post and L_fw; L_fw alone when fewer than 5 postings state a level; bounded 2-4. |
| `fn_saaty_value` | SCALAR FUNCTION | `@ratio decimal` | Table 3.6: frequency ratio to Saaty value 1-9. |
| `fn_seeded_unit` | SCALAR FUNCTION | `@seed int, @key varchar` | Reproducible random number in [0, 1) from a seed and a key (SHA-256). |
| `fn_shapiro_wilk_p` | SCALAR FUNCTION | `@w float, @n int` | p-value of the Shapiro-Wilk W statistic (Royston, AS R94). |
| `fn_sus_score` | SCALAR FUNCTION | `@uuid uniqueidentifier` | SUS score 0-100 of one respondent (items 1-10). |
| `fn_t_cdf` | SCALAR FUNCTION | `@t float, @df float` | Student t cumulative distribution (p-values). |
| `fn_t_quantile` | SCALAR FUNCTION | `@prob float, @df float` | Student t quantile (95% confidence intervals). |
| `fn_block_sizes` | INLINE TABLE-VALUED FUNCTION | `@panel_size int` | Block sizes of the Questionnaire C table for 5-8 experts. |
| `fn_competency_scores` | INLINE TABLE-VALUED FUNCTION | `@uuid uniqueidentifier, @variant varchar, @grade_weight float` | A_i, G_i and C_i,p of one respondent for an input variant and grade weight. |
| `fn_numbers` | INLINE TABLE-VALUED FUNCTION | `@n int` | Inline table of the numbers 1..n (used for resamples and draws). |

## 7. Triggers

| Trigger | Table | Fires on | Rule |
|---|---|---|---|
| `tg_course_grades_frozen` | `course_grades` | AFTER INSERT, UPDATE, DELETE | Course grades cannot change after Part IV is submitted. |
| `tg_expert_ratings_audit` | `expert_ratings` | AFTER UPDATE, DELETE | Writes every change of an expert rating to audit_log. |
| `tg_model_matrix_locked` | `model_matrix_cells` | AFTER INSERT, UPDATE, DELETE | Blocks changes to the matrix of a locked model. |
| `tg_model_stats_locked` | `model_pathway_stats` | AFTER INSERT, UPDATE, DELETE | Blocks changes to the CR statistics of a locked model. |
| `tg_model_weights_locked` | `model_weights` | AFTER INSERT, UPDATE, DELETE | Blocks changes to the weights of a locked model. |
| `tg_posting_codes_pathway` | `posting_codes` | AFTER INSERT, UPDATE | A posting can be coded only for competencies of its own pathway. |
| `tg_self_ratings_frozen` | `self_ratings` | AFTER INSERT, UPDATE, DELETE | Self-ratings cannot change after Part IV is submitted. |
