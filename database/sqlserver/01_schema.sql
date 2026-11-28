/* =============================================================================
   Web-Based Career Pathway Recommendation for BSIT Graduating Students and
   Fresh Graduates of PUP Quezon City Using AHP-Weighted Competency Matching

   01_schema.sql — tables and constraints (Microsoft SQL Server 2022 / Azure SQL)

   Re-running this script removes every object in schema [careerpath] first.
   Constraint naming:  pk_ primary key   fk_ foreign key   uq_ unique
                       df_ default       chk_ check
   ========================================================================== */
SET NOCOUNT ON;
GO

-- ---------------------------------------------------------------- cleanup ---
IF SCHEMA_ID('careerpath') IS NOT NULL
BEGIN
    DECLARE @sql NVARCHAR(MAX) = N'';

    SELECT @sql += N'ALTER TABLE careerpath.' + QUOTENAME(t.name) + N' DROP CONSTRAINT ' + QUOTENAME(fk.name) + N';'
    FROM sys.foreign_keys fk JOIN sys.tables t ON t.object_id = fk.parent_object_id
    WHERE t.schema_id = SCHEMA_ID('careerpath');
    EXEC sys.sp_executesql @sql;

    SET @sql = N'';
    SELECT @sql += N'DROP ' + CASE o.type WHEN 'V' THEN N'VIEW' WHEN 'P' THEN N'PROCEDURE' WHEN 'U' THEN N'TABLE' ELSE N'FUNCTION' END
                 + N' careerpath.' + QUOTENAME(o.name) + N';'
    FROM sys.objects o
    WHERE o.schema_id = SCHEMA_ID('careerpath') AND o.type IN ('V', 'P', 'FN', 'IF', 'TF', 'U')
    ORDER BY CASE o.type WHEN 'V' THEN 1 WHEN 'P' THEN 2 WHEN 'IF' THEN 3 WHEN 'TF' THEN 3 WHEN 'FN' THEN 4 ELSE 5 END;
    EXEC sys.sp_executesql @sql;

    SET @sql = N'';
    SELECT @sql += N'DROP TYPE careerpath.' + QUOTENAME(name) + N';' FROM sys.types WHERE schema_id = SCHEMA_ID('careerpath');
    EXEC sys.sp_executesql @sql;

    DROP SCHEMA careerpath;
END
GO
CREATE SCHEMA careerpath;
GO

/* -----------------------------------------------------------------------------
   A. REFERENCE TABLES (fixed before data collection)
   -------------------------------------------------------------------------- */

-- The four career pathways (Chapter 1, Scope).
CREATE TABLE careerpath.pathways (
    pathway_id       SMALLINT      NOT NULL,
    code             CHAR(2)       NOT NULL,
    name             VARCHAR(60)   NOT NULL,
    description      VARCHAR(400)  NOT NULL,
    display_order    SMALLINT      NOT NULL,
    min_postings     SMALLINT      NOT NULL CONSTRAINT df_pathways_min    DEFAULT 30,   -- Section 3.2(d)
    target_postings  SMALLINT      NOT NULL CONSTRAINT df_pathways_target DEFAULT 38,
    CONSTRAINT pk_pathways            PRIMARY KEY (pathway_id),
    CONSTRAINT uq_pathways_code       UNIQUE (code),
    CONSTRAINT uq_pathways_name       UNIQUE (name),
    CONSTRAINT uq_pathways_order      UNIQUE (display_order),
    CONSTRAINT chk_pathways_code      CHECK (code IN ('SD', 'TS', 'SA', 'DA')),
    CONSTRAINT chk_pathways_postings  CHECK (min_postings > 0 AND target_postings >= min_postings)
);

-- Table 3.1: the common 1-to-5 proficiency scale.
CREATE TABLE careerpath.proficiency_scale (
    level            SMALLINT      NOT NULL,
    meaning          VARCHAR(120)  NOT NULL,
    sfia_level       VARCHAR(60)   NOT NULL,
    posting_phrases  VARCHAR(300)  NOT NULL,
    CONSTRAINT pk_proficiency_scale  PRIMARY KEY (level),
    CONSTRAINT chk_proficiency_level CHECK (level BETWEEN 1 AND 5)
);

-- The 22 competencies (Questionnaire A, Part III).
CREATE TABLE careerpath.competencies (
    competency_id    SMALLINT      NOT NULL,
    code             CHAR(3)       NOT NULL,
    pathway_id       SMALLINT      NOT NULL,
    seq              SMALLINT      NOT NULL,
    name             VARCHAR(100)  NOT NULL,
    framework_level  SMALLINT      NULL,          -- L_fw (Section 3.6.5 step 3)
    framework_source VARCHAR(120)  NULL,
    CONSTRAINT pk_competencies             PRIMARY KEY (competency_id),
    CONSTRAINT uq_competencies_code        UNIQUE (code),
    CONSTRAINT uq_competencies_pathway_seq UNIQUE (pathway_id, seq),
    CONSTRAINT fk_competencies_pathway     FOREIGN KEY (pathway_id) REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_competencies_code       CHECK (LEFT(code, 2) IN ('SD', 'TS', 'SA', 'DA') AND RIGHT(code, 1) LIKE '[1-6]'),
    CONSTRAINT chk_competencies_seq        CHECK (seq BETWEEN 1 AND 6),
    CONSTRAINT chk_competencies_lfw        CHECK (framework_level IS NULL OR framework_level BETWEEN 2 AND 4)
);

-- The five level descriptions written for each competency (Part III).
CREATE TABLE careerpath.competency_level_descriptions (
    competency_id    SMALLINT      NOT NULL,
    level            SMALLINT      NOT NULL,
    description      VARCHAR(200)  NOT NULL,
    CONSTRAINT pk_competency_level_descriptions PRIMARY KEY (competency_id, level),
    CONSTRAINT fk_cld_competency FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id) ON DELETE CASCADE,
    CONSTRAINT fk_cld_level      FOREIGN KEY (level)         REFERENCES careerpath.proficiency_scale (level)
);

-- The 17 courses of Part IV (Table 3.3).
CREATE TABLE careerpath.courses (
    course_id        SMALLINT      NOT NULL,
    course_no        SMALLINT      NOT NULL,
    course_code      VARCHAR(30)   NOT NULL,
    title            VARCHAR(150)  NOT NULL,
    is_elective      BIT           NOT NULL CONSTRAINT df_courses_elective DEFAULT 0,
    CONSTRAINT pk_courses     PRIMARY KEY (course_id),
    CONSTRAINT uq_courses_no  UNIQUE (course_no),
    CONSTRAINT chk_courses_no CHECK (course_no BETWEEN 1 AND 17)
);

-- Many-to-many: a course maps to one or more competencies; seven competencies have none.
CREATE TABLE careerpath.course_competency_map (
    course_id        SMALLINT      NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    CONSTRAINT pk_course_competency_map PRIMARY KEY (course_id, competency_id),
    CONSTRAINT fk_ccm_course     FOREIGN KEY (course_id)     REFERENCES careerpath.courses (course_id) ON DELETE CASCADE,
    CONSTRAINT fk_ccm_competency FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id) ON DELETE CASCADE
);

-- Table 3.7: conversion of PUP grades to competency scores.
CREATE TABLE careerpath.grade_conversion (
    pup_grade        DECIMAL(3,2)  NOT NULL,
    converted_score  DECIMAL(2,1)  NOT NULL,
    description      VARCHAR(30)   NOT NULL,
    CONSTRAINT pk_grade_conversion PRIMARY KEY (pup_grade),
    CONSTRAINT chk_grade_value     CHECK (pup_grade IN (1.00, 1.25, 1.50, 1.75, 2.00, 2.25, 2.50, 2.75, 3.00)),
    CONSTRAINT chk_grade_score     CHECK (converted_score BETWEEN 1.0 AND 5.0)
);

-- Table 3.6: conversion of frequency ratios to Saaty's 1-9 scale.
CREATE TABLE careerpath.saaty_scale (
    saaty_value      SMALLINT      NOT NULL,
    ratio_min        DECIMAL(5,2)  NOT NULL,
    ratio_max        DECIMAL(5,2)  NULL,          -- NULL = no upper bound (8.50 or more)
    meaning          VARCHAR(60)   NOT NULL,
    CONSTRAINT pk_saaty_scale     PRIMARY KEY (saaty_value),
    CONSTRAINT uq_saaty_ratio_min UNIQUE (ratio_min),
    CONSTRAINT chk_saaty_value    CHECK (saaty_value BETWEEN 1 AND 9),
    CONSTRAINT chk_saaty_range    CHECK (ratio_max IS NULL OR ratio_max > ratio_min)
);

-- Saaty's Random Index (Section 3.6.4).
CREATE TABLE careerpath.random_index (
    n                SMALLINT      NOT NULL,
    ri               DECIMAL(4,2)  NOT NULL,
    CONSTRAINT pk_random_index  PRIMARY KEY (n),
    CONSTRAINT chk_random_index CHECK (n BETWEEN 1 AND 10 AND ri >= 0)
);

-- Part II items (Table 3.2).
CREATE TABLE careerpath.survey_items (
    item_code        VARCHAR(3)    NOT NULL,
    item_type        VARCHAR(10)   NOT NULL,
    seq              SMALLINT      NOT NULL,
    statement        VARCHAR(200)  NOT NULL,
    short_form       VARCHAR(80)   NOT NULL,
    source           VARCHAR(150)  NOT NULL,
    CONSTRAINT pk_survey_items          PRIMARY KEY (item_code),
    CONSTRAINT uq_survey_items_type_seq UNIQUE (item_type, seq),
    CONSTRAINT chk_survey_item_type     CHECK (item_type IN ('challenge', 'strategy')),
    CONSTRAINT chk_survey_item_code     CHECK (item_code LIKE '[CS][1-9]' OR item_code IN ('C10', 'S10'))
);

-- Part V: SUS items 1-10 and the additional item 11.
CREATE TABLE careerpath.sus_items (
    item_no          SMALLINT      NOT NULL,
    statement        VARCHAR(200)  NOT NULL,
    is_sus           BIT           NOT NULL CONSTRAINT df_sus_items_is_sus DEFAULT 1,
    CONSTRAINT pk_sus_items     PRIMARY KEY (item_no),
    CONSTRAINT chk_sus_item_no  CHECK (item_no BETWEEN 1 AND 11),
    CONSTRAINT chk_sus_item_11  CHECK ((item_no = 11 AND is_sus = 0) OR (item_no <> 11 AND is_sus = 1))
);

/* -----------------------------------------------------------------------------
   B. JOB POSTING DATA (Phase 1, Job Posting Extraction Sheet)
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.job_portals (
    portal_id        SMALLINT      IDENTITY(1, 1) NOT NULL,
    name             VARCHAR(40)   NOT NULL,
    CONSTRAINT pk_job_portals PRIMARY KEY (portal_id),
    CONSTRAINT uq_job_portals UNIQUE (name)
);

CREATE TABLE careerpath.coders (
    coder_id         SMALLINT      IDENTITY(1, 1) NOT NULL,
    name             VARCHAR(80)   NOT NULL,
    coder_role       VARCHAR(10)   NOT NULL CONSTRAINT df_coders_role DEFAULT 'primary',
    CONSTRAINT pk_coders       PRIMARY KEY (coder_id),
    CONSTRAINT uq_coders_name  UNIQUE (name),
    CONSTRAINT chk_coders_role CHECK (coder_role IN ('primary', 'second'))
);

CREATE TABLE careerpath.job_postings (
    posting_id       INT           IDENTITY(1, 1) NOT NULL,
    posting_ref      VARCHAR(20)   NOT NULL,
    pathway_id       SMALLINT      NOT NULL,
    portal_id        SMALLINT      NOT NULL,
    title            VARCHAR(200)  NOT NULL,
    title_keyword    VARCHAR(80)   NOT NULL,
    entry_rule       VARCHAR(15)   NOT NULL,
    employer_name    VARCHAR(150)  NOT NULL,     -- duplicate check only, never reported
    city             VARCHAR(80)   NULL,
    country          VARCHAR(40)   NOT NULL CONSTRAINT df_job_postings_country DEFAULT 'Philippines',
    access_date      DATE          NOT NULL,
    posting_date     DATE          NULL,
    saved_file       VARCHAR(200)  NOT NULL,
    is_bpo           BIT           NOT NULL CONSTRAINT df_job_postings_bpo    DEFAULT 0,
    is_sample        BIT           NOT NULL CONSTRAINT df_job_postings_sample DEFAULT 0,  -- 1 = demo data
    status           VARCHAR(10)   NOT NULL CONSTRAINT df_job_postings_status DEFAULT 'included',
    exclusion_reason VARCHAR(300)  NULL,
    created_at       DATETIME2(0)  NOT NULL CONSTRAINT df_job_postings_created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_job_postings         PRIMARY KEY (posting_id),
    CONSTRAINT uq_job_postings_ref     UNIQUE (posting_ref),
    CONSTRAINT fk_job_postings_pathway FOREIGN KEY (pathway_id) REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT fk_job_postings_portal  FOREIGN KEY (portal_id)  REFERENCES careerpath.job_portals (portal_id),
    CONSTRAINT chk_job_postings_rule   CHECK (entry_rule IN ('fresh_graduate', 'max_2_years', 'entry_title')),
    CONSTRAINT chk_job_postings_status CHECK (status IN ('included', 'excluded')),
    CONSTRAINT chk_job_postings_reason CHECK (status = 'included' OR exclusion_reason IS NOT NULL),
    CONSTRAINT chk_job_postings_dates  CHECK (posting_date IS NULL OR posting_date <= access_date),
    -- Inclusion rule 1: the job is in the Philippines.
    CONSTRAINT chk_job_postings_country CHECK (status = 'excluded' OR country = 'Philippines'),
    -- Inclusion rule 3: no senior-level words in the title.
    CONSTRAINT chk_job_postings_title  CHECK (status = 'excluded' OR (
            ' ' + title + ' ' NOT LIKE '%[^a-z]senior[^a-z]%'     AND ' ' + title + ' ' NOT LIKE '%[^a-z]sr[^a-z]%'
        AND ' ' + title + ' ' NOT LIKE '%[^a-z]lead[^a-z]%'       AND ' ' + title + ' ' NOT LIKE '%[^a-z]principal[^a-z]%'
        AND ' ' + title + ' ' NOT LIKE '%[^a-z]manager[^a-z]%'    AND ' ' + title + ' ' NOT LIKE '%[^a-z]head[^a-z]%'
        AND ' ' + title + ' ' NOT LIKE '%[^a-z]supervisor[^a-z]%' AND ' ' + title + ' ' NOT LIKE '%[^a-z]architect[^a-z]%')),
    -- Inclusion rule 6: BPO accounts only count for Technical Support.
    CONSTRAINT chk_job_postings_bpo    CHECK (is_bpo = 0 OR pathway_id = 2)
);

-- Inclusion rule 4: the same job by the same employer counts once (a repost for another city too).
CREATE UNIQUE INDEX uq_job_postings_duplicate
    ON careerpath.job_postings (pathway_id, employer_name, title)
    WHERE status = 'included';

-- One row per posting x competency x coder: the 2/1/0 code and stated level.
CREATE TABLE careerpath.posting_codes (
    posting_id       INT           NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    coder_id         SMALLINT      NOT NULL,
    code             SMALLINT      NOT NULL CONSTRAINT df_posting_codes_code DEFAULT 0,
    stated_phrase    VARCHAR(120)  NULL,
    stated_level     SMALLINT      NULL,
    CONSTRAINT pk_posting_codes           PRIMARY KEY (posting_id, competency_id, coder_id),
    CONSTRAINT fk_posting_codes_posting   FOREIGN KEY (posting_id)    REFERENCES careerpath.job_postings (posting_id) ON DELETE CASCADE,
    CONSTRAINT fk_posting_codes_comp      FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT fk_posting_codes_coder     FOREIGN KEY (coder_id)      REFERENCES careerpath.coders (coder_id),
    CONSTRAINT chk_posting_codes_code     CHECK (code IN (0, 1, 2)),
    CONSTRAINT chk_posting_codes_level    CHECK (stated_level IS NULL OR stated_level BETWEEN 2 AND 5),
    CONSTRAINT chk_posting_codes_unlisted CHECK (code > 0 OR stated_level IS NULL)
);

-- Listed skills that match no competency of the pathway (competency-list check).
CREATE TABLE careerpath.posting_extra_skills (
    posting_id       INT           NOT NULL,
    skill_name       VARCHAR(80)   NOT NULL,
    CONSTRAINT pk_posting_extra_skills PRIMARY KEY (posting_id, skill_name),
    CONSTRAINT fk_pes_posting FOREIGN KEY (posting_id) REFERENCES careerpath.job_postings (posting_id) ON DELETE CASCADE
);

/* -----------------------------------------------------------------------------
   C. DERIVED MODEL (weights and required levels, frozen before data collection)
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.model_versions (
    model_id         INT           IDENTITY(1, 1) NOT NULL,
    created_at       DATETIME2(0)  NOT NULL CONSTRAINT df_model_versions_created DEFAULT SYSUTCDATETIME(),
    notes            VARCHAR(300)  NULL,
    uses_sample_data BIT           NOT NULL CONSTRAINT df_model_versions_sample DEFAULT 0,
    is_active        BIT           NOT NULL CONSTRAINT df_model_versions_active DEFAULT 0,
    locked_at        DATETIME2(0)  NULL,           -- set when data collection starts
    CONSTRAINT pk_model_versions PRIMARY KEY (model_id),
    CONSTRAINT chk_model_lock    CHECK (locked_at IS NULL OR is_active = 1)
);
-- Only one model can be active at a time.
CREATE UNIQUE INDEX uq_model_versions_active ON careerpath.model_versions (is_active) WHERE is_active = 1;

CREATE TABLE careerpath.model_pathway_stats (
    model_id          INT           NOT NULL,
    pathway_id        SMALLINT      NOT NULL,
    n_postings        SMALLINT      NOT NULL,
    lambda_max        DECIMAL(12,6) NOT NULL,
    consistency_index DECIMAL(12,6) NOT NULL,
    consistency_ratio DECIMAL(12,6) NOT NULL,
    is_consistent     BIT           NOT NULL,
    CONSTRAINT pk_model_pathway_stats PRIMARY KEY (model_id, pathway_id),
    CONSTRAINT fk_mps_model   FOREIGN KEY (model_id)   REFERENCES careerpath.model_versions (model_id) ON DELETE CASCADE,
    CONSTRAINT fk_mps_pathway FOREIGN KEY (pathway_id) REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_mps_consistent CHECK ((is_consistent = 1 AND consistency_ratio <= 0.10) OR (is_consistent = 0 AND consistency_ratio > 0.10))
);

CREATE TABLE careerpath.model_weights (
    model_id         INT           NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    f_score          INT           NOT NULL,       -- F(i), Section 3.6.1
    n_listing        INT           NOT NULL,       -- postings coded 1 or 2
    share            DECIMAL(6,4)  NOT NULL,       -- s_i, Section 3.6.7
    ahp_weight       DECIMAL(10,8) NOT NULL,       -- w_i, Section 3.6.3
    dr_weight        DECIMAL(10,8) NOT NULL,       -- w_i^DR
    ew_weight        DECIMAL(10,8) NOT NULL,       -- w_i^EW
    l_post           SMALLINT      NULL,           -- posting median level
    l_fw             SMALLINT      NULL,           -- framework anchor
    required_level   SMALLINT      NOT NULL,       -- R_i,p, Section 3.6.5
    CONSTRAINT pk_model_weights PRIMARY KEY (model_id, competency_id),
    CONSTRAINT fk_mw_model      FOREIGN KEY (model_id)      REFERENCES careerpath.model_versions (model_id) ON DELETE CASCADE,
    CONSTRAINT fk_mw_competency FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT chk_mw_weights   CHECK (ahp_weight BETWEEN 0 AND 1 AND dr_weight BETWEEN 0 AND 1 AND ew_weight BETWEEN 0 AND 1),
    CONSTRAINT chk_mw_share     CHECK (share BETWEEN 0 AND 1 AND f_score >= 0 AND n_listing >= 0),
    CONSTRAINT chk_mw_required  CHECK (required_level BETWEEN 2 AND 4)
);

-- Every cell of the pairwise comparison matrix of each pathway (kept for the defense / audit).
CREATE TABLE careerpath.model_matrix_cells (
    model_id         INT           NOT NULL,
    row_competency   SMALLINT      NOT NULL,
    col_competency   SMALLINT      NOT NULL,
    ratio            DECIMAL(8,2)  NOT NULL,       -- r_ij rounded half up
    saaty_value      DECIMAL(14,10) NOT NULL,      -- a_ij
    CONSTRAINT pk_model_matrix_cells PRIMARY KEY (model_id, row_competency, col_competency),
    CONSTRAINT fk_mmc_model FOREIGN KEY (model_id)       REFERENCES careerpath.model_versions (model_id) ON DELETE CASCADE,
    CONSTRAINT fk_mmc_row   FOREIGN KEY (row_competency) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT fk_mmc_col   FOREIGN KEY (col_competency) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT chk_mmc_value CHECK (saaty_value > 0)
);

-- Bootstrap weight stability (Section 3.6.4, descriptive).
CREATE TABLE careerpath.bootstrap_runs (
    run_id           INT           IDENTITY(1, 1) NOT NULL,
    model_id         INT           NOT NULL,
    resamples        INT           NOT NULL CONSTRAINT df_bootstrap_resamples DEFAULT 1000,
    seed             INT           NOT NULL,
    run_at           DATETIME2(0)  NOT NULL CONSTRAINT df_bootstrap_run_at DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_bootstrap_runs  PRIMARY KEY (run_id),
    CONSTRAINT fk_br_model        FOREIGN KEY (model_id) REFERENCES careerpath.model_versions (model_id) ON DELETE CASCADE,
    CONSTRAINT chk_br_resamples   CHECK (resamples BETWEEN 10 AND 10000)
);

CREATE TABLE careerpath.bootstrap_weights (
    run_id           INT           NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    ci_low           DECIMAL(10,8) NOT NULL,
    ci_high          DECIMAL(10,8) NOT NULL,
    CONSTRAINT pk_bootstrap_weights PRIMARY KEY (run_id, competency_id),
    CONSTRAINT fk_bw_run  FOREIGN KEY (run_id)        REFERENCES careerpath.bootstrap_runs (run_id) ON DELETE CASCADE,
    CONSTRAINT fk_bw_comp FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT chk_bw_ci  CHECK (ci_low <= ci_high)
);

CREATE TABLE careerpath.bootstrap_pathway_stability (
    run_id            INT          NOT NULL,
    pathway_id        SMALLINT     NOT NULL,
    top_competency_id SMALLINT     NOT NULL,      -- top-weighted competency with all postings
    top_keep_pct      DECIMAL(6,2) NOT NULL,      -- % of resamples keeping it on top
    CONSTRAINT pk_bootstrap_pathway_stability PRIMARY KEY (run_id, pathway_id),
    CONSTRAINT fk_bps_run     FOREIGN KEY (run_id)            REFERENCES careerpath.bootstrap_runs (run_id) ON DELETE CASCADE,
    CONSTRAINT fk_bps_pathway FOREIGN KEY (pathway_id)        REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT fk_bps_comp    FOREIGN KEY (top_competency_id) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT chk_bps_pct    CHECK (top_keep_pct BETWEEN 0 AND 100)
);

/* -----------------------------------------------------------------------------
   D. LEARNING RESOURCES (2-3 free resources per competency)
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.learning_resources (
    resource_id      INT           IDENTITY(1, 1) NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    title            VARCHAR(150)  NOT NULL,
    provider         VARCHAR(80)   NOT NULL,
    url              VARCHAR(300)  NOT NULL,
    resource_type    VARCHAR(15)   NOT NULL CONSTRAINT df_lr_type   DEFAULT 'course',
    is_free          BIT           NOT NULL CONSTRAINT df_lr_free   DEFAULT 1,
    checked_on       DATE          NULL,          -- date the researchers verified it
    is_active        BIT           NOT NULL CONSTRAINT df_lr_active DEFAULT 1,
    CONSTRAINT pk_learning_resources     PRIMARY KEY (resource_id),
    CONSTRAINT uq_learning_resources_url UNIQUE (competency_id, url),
    CONSTRAINT fk_lr_competency          FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id) ON DELETE CASCADE,
    CONSTRAINT chk_lr_type               CHECK (resource_type IN ('course', 'tutorial', 'practice', 'documentation', 'video')),
    CONSTRAINT chk_lr_free               CHECK (is_free = 1),
    CONSTRAINT chk_lr_url                CHECK (url LIKE 'https://%')
);

/* -----------------------------------------------------------------------------
   E. ACCOUNTS AND RESPONDENTS (Questionnaire A)
      Account details are stored apart from answers; answers are keyed by a UUID.
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.accounts (
    account_id       INT           IDENTITY(1, 1) NOT NULL,
    email            VARCHAR(150)  NOT NULL,
    display_name     VARCHAR(80)   NOT NULL,
    password_hash    VARCHAR(255)  NOT NULL,
    role             VARCHAR(10)   NOT NULL CONSTRAINT df_accounts_role    DEFAULT 'respondent',
    created_at       DATETIME2(0)  NOT NULL CONSTRAINT df_accounts_created DEFAULT SYSUTCDATETIME(),
    last_login_at    DATETIME2(0)  NULL,
    CONSTRAINT pk_accounts        PRIMARY KEY (account_id),
    CONSTRAINT uq_accounts_email  UNIQUE (email),
    CONSTRAINT chk_accounts_role  CHECK (role IN ('respondent', 'researcher')),
    CONSTRAINT chk_accounts_email CHECK (email = LOWER(email) COLLATE Latin1_General_BIN2
                                         AND email LIKE '%_@_%._%' AND email NOT LIKE '% %')
);

-- One-to-one with accounts. Holds the consent and Part I answers.
CREATE TABLE careerpath.respondents (
    respondent_uuid       UNIQUEIDENTIFIER NOT NULL CONSTRAINT df_respondents_uuid DEFAULT NEWID(),
    account_id            INT           NOT NULL,
    consent_eligible      BIT           NOT NULL,
    consent_participate   BIT           NOT NULL,
    consent_expert_review BIT           NOT NULL CONSTRAINT df_respondents_expert  DEFAULT 0,
    consented_at          DATETIME2(0)  NOT NULL CONSTRAINT df_respondents_consent DEFAULT SYSUTCDATETIME(),
    respondent_status     VARCHAR(15)   NULL,                     -- Part I item 1
    grad_month            SMALLINT      NULL,                     -- Part I item 2
    grad_year             SMALLINT      NULL,
    current_job_pathway   VARCHAR(12)   NULL,                     -- Part I item 3 (optional)
    part2_completed_at    DATETIME2(0)  NULL,                     -- Part II may have no checks
    other_challenge       VARCHAR(300)  NULL,                     -- Part II "Others"
    other_strategy        VARCHAR(300)  NULL,
    grades_confirmed      BIT           NOT NULL CONSTRAINT df_respondents_confirmed DEFAULT 0,  -- Part IV box
    is_demo               BIT           NOT NULL CONSTRAINT df_respondents_demo      DEFAULT 0,  -- 1 = synthetic
    CONSTRAINT pk_respondents          PRIMARY KEY (respondent_uuid),
    CONSTRAINT uq_respondents_account  UNIQUE (account_id),
    CONSTRAINT fk_respondents_account  FOREIGN KEY (account_id) REFERENCES careerpath.accounts (account_id) ON DELETE CASCADE,
    CONSTRAINT chk_respondents_consent CHECK (consent_eligible = 1 AND consent_participate = 1),
    CONSTRAINT chk_respondents_status  CHECK (respondent_status IS NULL OR respondent_status IN ('graduating', 'fresh_graduate')),
    CONSTRAINT chk_respondents_month   CHECK (grad_month IS NULL OR grad_month BETWEEN 1 AND 12),
    CONSTRAINT chk_respondents_year    CHECK (grad_year IS NULL OR grad_year BETWEEN 2020 AND 2035),
    CONSTRAINT chk_respondents_job     CHECK (current_job_pathway IS NULL OR current_job_pathway IN
        ('SD', 'TS', 'SA', 'DA', 'other_it', 'non_it', 'not_working')),
    -- Item 3 is for BSIT Fresh Graduates only.
    CONSTRAINT chk_respondents_job_grp CHECK (current_job_pathway IS NULL OR respondent_status = 'fresh_graduate')
);

-- Part II: the statements a respondent checked (many-to-many).
CREATE TABLE careerpath.respondent_survey_checks (
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    item_code        VARCHAR(3)    NOT NULL,
    CONSTRAINT pk_respondent_survey_checks PRIMARY KEY (respondent_uuid, item_code),
    CONSTRAINT fk_rsc_respondent FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid) ON DELETE CASCADE,
    CONSTRAINT fk_rsc_item       FOREIGN KEY (item_code)       REFERENCES careerpath.survey_items (item_code)
);

-- Part III: self-ratings A_i.
CREATE TABLE careerpath.self_ratings (
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    rating           SMALLINT      NOT NULL,
    CONSTRAINT pk_self_ratings  PRIMARY KEY (respondent_uuid, competency_id),
    CONSTRAINT fk_sr_respondent FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid) ON DELETE CASCADE,
    CONSTRAINT fk_sr_competency FOREIGN KEY (competency_id)   REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT fk_sr_level      FOREIGN KEY (rating)          REFERENCES careerpath.proficiency_scale (level),
    CONSTRAINT chk_sr_rating    CHECK (rating BETWEEN 1 AND 5)
);

-- Part IV: one row per course: a final grade, or one of the two check boxes.
CREATE TABLE careerpath.course_grades (
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    course_id        SMALLINT      NOT NULL,
    grade_status     VARCHAR(10)   NOT NULL CONSTRAINT df_course_grades_status DEFAULT 'graded',
    pup_grade        DECIMAL(3,2)  NULL,
    CONSTRAINT pk_course_grades     PRIMARY KEY (respondent_uuid, course_id),
    CONSTRAINT fk_cg_respondent     FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid) ON DELETE CASCADE,
    CONSTRAINT fk_cg_course         FOREIGN KEY (course_id)       REFERENCES careerpath.courses (course_id),
    CONSTRAINT fk_cg_grade          FOREIGN KEY (pup_grade)       REFERENCES careerpath.grade_conversion (pup_grade),
    CONSTRAINT chk_cg_status        CHECK (grade_status IN ('graded', 'not_yet', 'not_passed')),
    CONSTRAINT chk_cg_grade_present CHECK ((grade_status = 'graded' AND pup_grade IS NOT NULL) OR (grade_status <> 'graded' AND pup_grade IS NULL))
);

-- One submission per respondent (duplicates are not counted, Scope).
CREATE TABLE careerpath.assessments (
    assessment_id     INT           IDENTITY(1, 1) NOT NULL,
    respondent_uuid   UNIQUEIDENTIFIER NOT NULL,
    model_id          INT           NOT NULL,
    submitted_at      DATETIME2(0)  NOT NULL CONSTRAINT df_assessments_submitted DEFAULT SYSUTCDATETIME(),
    results_viewed_at DATETIME2(0)  NULL,
    is_straightline   BIT           NOT NULL CONSTRAINT df_assessments_straight DEFAULT 0,  -- same rating on all 22
    top_pathway_id    SMALLINT      NOT NULL,
    CONSTRAINT pk_assessments         PRIMARY KEY (assessment_id),
    CONSTRAINT uq_assessments_resp    UNIQUE (respondent_uuid),
    CONSTRAINT fk_assessments_resp    FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid) ON DELETE CASCADE,
    CONSTRAINT fk_assessments_model   FOREIGN KEY (model_id)        REFERENCES careerpath.model_versions (model_id),
    CONSTRAINT fk_assessments_top     FOREIGN KEY (top_pathway_id)  REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_assessments_viewed CHECK (results_viewed_at IS NULL OR results_viewed_at >= submitted_at)
);

-- A_i, G_i, C_i,p and the gap of every competency for one assessment.
CREATE TABLE careerpath.assessment_competency_scores (
    assessment_id    INT           NOT NULL,
    competency_id    SMALLINT      NOT NULL,
    a_score          DECIMAL(6,3)  NOT NULL,
    g_score          DECIMAL(6,3)  NULL,          -- NULL = no passed mapped course
    c_score          DECIMAL(6,3)  NOT NULL,
    required_level   SMALLINT      NOT NULL,
    deficit          DECIMAL(6,3)  NOT NULL,
    weighted_gap     DECIMAL(12,8) NOT NULL,
    CONSTRAINT pk_assessment_competency_scores PRIMARY KEY (assessment_id, competency_id),
    CONSTRAINT fk_acs_assessment FOREIGN KEY (assessment_id) REFERENCES careerpath.assessments (assessment_id) ON DELETE CASCADE,
    CONSTRAINT fk_acs_competency FOREIGN KEY (competency_id) REFERENCES careerpath.competencies (competency_id),
    CONSTRAINT chk_acs_range     CHECK (a_score BETWEEN 1 AND 5 AND c_score BETWEEN 1 AND 5 AND (g_score IS NULL OR g_score BETWEEN 1 AND 5)),
    CONSTRAINT chk_acs_deficit   CHECK (deficit >= 0 AND weighted_gap >= 0)
);

-- S_p under each weighting / input variant, plus RF_p for the AHP method.
CREATE TABLE careerpath.assessment_pathway_scores (
    assessment_id    INT           NOT NULL,
    pathway_id       SMALLINT      NOT NULL,
    method           VARCHAR(12)   NOT NULL,
    match_score      DECIMAL(10,6) NOT NULL,
    requirement_fit  DECIMAL(7,3)  NULL,          -- only for method = 'AHP'
    CONSTRAINT pk_assessment_pathway_scores PRIMARY KEY (assessment_id, pathway_id, method),
    CONSTRAINT fk_aps_assessment FOREIGN KEY (assessment_id) REFERENCES careerpath.assessments (assessment_id) ON DELETE CASCADE,
    CONSTRAINT fk_aps_pathway    FOREIGN KEY (pathway_id)    REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_aps_method    CHECK (method IN ('AHP', 'DR', 'EW', 'AHP_SELF', 'AHP_GRADE', 'AHP_G30', 'AHP_G70')),
    CONSTRAINT chk_aps_score     CHECK (match_score BETWEEN 0 AND 5),
    CONSTRAINT chk_aps_rf        CHECK ((method = 'AHP' AND requirement_fit BETWEEN 0 AND 100) OR (method <> 'AHP' AND requirement_fit IS NULL))
);

-- Part V: SUS items 1-10 and item 11.
CREATE TABLE careerpath.sus_responses (
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    item_no          SMALLINT      NOT NULL,
    response         SMALLINT      NOT NULL,
    answered_at      DATETIME2(0)  NOT NULL CONSTRAINT df_sus_answered DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_sus_responses  PRIMARY KEY (respondent_uuid, item_no),
    CONSTRAINT fk_sus_respondent FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid) ON DELETE CASCADE,
    CONSTRAINT fk_sus_item       FOREIGN KEY (item_no)         REFERENCES careerpath.sus_items (item_no),
    CONSTRAINT chk_sus_response  CHECK (response BETWEEN 1 AND 5)
);

-- % of bootstrap resamples in which each validation profile keeps the same top pathway.
CREATE TABLE careerpath.bootstrap_profile_stability (
    run_id           INT           NOT NULL,
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    keep_pct         DECIMAL(6,2)  NOT NULL,
    CONSTRAINT pk_bootstrap_profile_stability PRIMARY KEY (run_id, respondent_uuid),
    CONSTRAINT fk_bprs_run        FOREIGN KEY (run_id)          REFERENCES careerpath.bootstrap_runs (run_id) ON DELETE CASCADE,
    CONSTRAINT fk_bprs_respondent FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid),
    CONSTRAINT chk_bprs_pct       CHECK (keep_pct BETWEEN 0 AND 100)
);

/* -----------------------------------------------------------------------------
   F. VALIDATION (Questionnaires B and C)
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.experts (
    expert_code            VARCHAR(3)    NOT NULL,
    has_bsit               BIT           NOT NULL,
    experience_band        VARCHAR(5)    NOT NULL,
    pathway_id             SMALLINT      NOT NULL,
    job_title              VARCHAR(100)  NOT NULL,
    has_conflict           BIT           NOT NULL CONSTRAINT df_experts_conflict DEFAULT 0,
    consent_signed         BIT           NOT NULL CONSTRAINT df_experts_consent  DEFAULT 0,
    confidentiality_signed BIT           NOT NULL CONSTRAINT df_experts_confid   DEFAULT 0,
    status                 VARCHAR(10)   NOT NULL CONSTRAINT df_experts_status   DEFAULT 'active',
    replaces_expert        VARCHAR(3)    NULL,
    CONSTRAINT pk_experts           PRIMARY KEY (expert_code),
    CONSTRAINT fk_experts_pathway   FOREIGN KEY (pathway_id)      REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT fk_experts_replaces  FOREIGN KEY (replaces_expert) REFERENCES careerpath.experts (expert_code),
    CONSTRAINT chk_experts_code     CHECK (expert_code LIKE 'E[1-9]' OR expert_code LIKE 'E[1-9][0-9]'),
    -- Questionnaire B screening: all must pass to be eligible.
    CONSTRAINT chk_experts_eligible CHECK (has_bsit = 1 AND has_conflict = 0 AND consent_signed = 1 AND confidentiality_signed = 1),
    CONSTRAINT chk_experts_band     CHECK (experience_band IN ('3-5', '6-10', '10+')),
    CONSTRAINT chk_experts_status   CHECK (status IN ('active', 'withdrawn')),
    CONSTRAINT chk_experts_self     CHECK (replaces_expert IS NULL OR replaces_expert <> expert_code)
);

CREATE TABLE careerpath.validation_selections (
    selection_id     INT           IDENTITY(1, 1) NOT NULL,
    seed             INT           NOT NULL,
    panel_size       SMALLINT      NOT NULL,
    code_draws       SMALLINT      NOT NULL CONSTRAINT df_vs_draws    DEFAULT 1,   -- times the code order was drawn
    selected_at      DATETIME2(0)  NOT NULL CONSTRAINT df_vs_selected DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_validation_selections PRIMARY KEY (selection_id),
    CONSTRAINT chk_vs_panel CHECK (panel_size BETWEEN 5 AND 8)
);

-- The key file: profile code -> UUID. Researchers only; experts never see it.
CREATE TABLE careerpath.validation_profiles (
    profile_code     CHAR(3)       NOT NULL,
    selection_id     INT           NOT NULL,
    respondent_uuid  UNIQUEIDENTIFIER NOT NULL,
    block_no         SMALLINT      NOT NULL CONSTRAINT df_vp_block DEFAULT 1,
    CONSTRAINT pk_validation_profiles PRIMARY KEY (profile_code),
    CONSTRAINT uq_validation_profiles UNIQUE (respondent_uuid),
    CONSTRAINT fk_vp_selection  FOREIGN KEY (selection_id)    REFERENCES careerpath.validation_selections (selection_id) ON DELETE CASCADE,
    CONSTRAINT fk_vp_respondent FOREIGN KEY (respondent_uuid) REFERENCES careerpath.respondents (respondent_uuid),
    CONSTRAINT chk_vp_code      CHECK (profile_code LIKE 'P0[1-9]' OR profile_code LIKE 'P[12][0-9]' OR profile_code = 'P30'),
    CONSTRAINT chk_vp_block     CHECK (block_no BETWEEN 1 AND 8)
);

-- Expert e rates blocks e, e+1, e+2 (cyclic).
CREATE TABLE careerpath.expert_block_assignments (
    expert_code      VARCHAR(3)    NOT NULL,
    block_no         SMALLINT      NOT NULL,
    CONSTRAINT pk_expert_block_assignments PRIMARY KEY (expert_code, block_no),
    CONSTRAINT fk_eba_expert FOREIGN KEY (expert_code) REFERENCES careerpath.experts (expert_code),
    CONSTRAINT chk_eba_block CHECK (block_no BETWEEN 1 AND 8)
);

-- One grading row of the Expert Profile Grading Form = 4 rows here.
CREATE TABLE careerpath.expert_ratings (
    profile_code     CHAR(3)       NOT NULL,
    expert_code      VARCHAR(3)    NOT NULL,
    pathway_id       SMALLINT      NOT NULL,
    rating           SMALLINT      NOT NULL,
    recorded_at      DATETIME2(0)  NOT NULL CONSTRAINT df_er_recorded DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_expert_ratings PRIMARY KEY (profile_code, expert_code, pathway_id),
    CONSTRAINT fk_er_profile FOREIGN KEY (profile_code) REFERENCES careerpath.validation_profiles (profile_code) ON DELETE CASCADE,
    CONSTRAINT fk_er_expert  FOREIGN KEY (expert_code)  REFERENCES careerpath.experts (expert_code),
    CONSTRAINT fk_er_pathway FOREIGN KEY (pathway_id)   REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_er_rating CHECK (rating BETWEEN 1 AND 5)
);

/* -----------------------------------------------------------------------------
   G. AUDIT TRAIL
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.audit_log (
    log_id           BIGINT        IDENTITY(1, 1) NOT NULL,
    table_name       VARCHAR(60)   NOT NULL,
    action           VARCHAR(10)   NOT NULL,
    row_key          VARCHAR(200)  NOT NULL,
    logged_at        DATETIME2(0)  NOT NULL CONSTRAINT df_audit_logged DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_audit_log     PRIMARY KEY (log_id),
    CONSTRAINT chk_audit_action CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'EXEC'))
);

/* -----------------------------------------------------------------------------
   H. WEB SESSIONS
   Sign-in sessions of the web app, kept in the database so the app also works
   on hosts that run several short-lived copies of it (Vercel functions). Only a
   SHA-256 hash of the session cookie is stored, never the cookie itself.
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.web_sessions (
    session_hash     BINARY(32)    NOT NULL,
    session_data     NVARCHAR(MAX) NOT NULL CONSTRAINT df_web_sessions_data    DEFAULT N'',
    created_at       DATETIME2(0)  NOT NULL CONSTRAINT df_web_sessions_created DEFAULT SYSUTCDATETIME(),
    last_seen_at     DATETIME2(0)  NOT NULL CONSTRAINT df_web_sessions_seen    DEFAULT SYSUTCDATETIME(),
    expires_at       DATETIME2(0)  NOT NULL,
    CONSTRAINT pk_web_sessions        PRIMARY KEY (session_hash),
    CONSTRAINT chk_web_sessions_times CHECK (expires_at > created_at AND last_seen_at >= created_at)
);
CREATE INDEX ix_web_sessions_expires ON careerpath.web_sessions (expires_at);

/* -----------------------------------------------------------------------------
   I. EXPERT CONSULTATION REQUESTS (GrowTern feature outside the study)
   A signed-in user may ask one of the listed practitioners for a career talk.
   Not used by the analysis; not linked to any answer or score.
   -------------------------------------------------------------------------- */

CREATE TABLE careerpath.consultation_requests (
    request_id       INT           IDENTITY(1, 1) NOT NULL,
    account_id       INT           NOT NULL,
    expert_ref       VARCHAR(40)   NOT NULL,
    pathway_id       SMALLINT      NOT NULL,
    preferred_mode   VARCHAR(10)   NOT NULL,
    message          NVARCHAR(2000) NOT NULL,
    status           VARCHAR(10)   NOT NULL CONSTRAINT df_cr_status  DEFAULT 'pending',
    created_at       DATETIME2(0)  NOT NULL CONSTRAINT df_cr_created DEFAULT SYSUTCDATETIME(),
    CONSTRAINT pk_consultation_requests PRIMARY KEY (request_id),
    CONSTRAINT fk_cr_account FOREIGN KEY (account_id) REFERENCES careerpath.accounts (account_id) ON DELETE CASCADE,
    CONSTRAINT fk_cr_pathway FOREIGN KEY (pathway_id) REFERENCES careerpath.pathways (pathway_id),
    CONSTRAINT chk_cr_mode    CHECK (preferred_mode IN ('Online', 'In-person')),
    CONSTRAINT chk_cr_message CHECK (LEN(message) BETWEEN 10 AND 2000),
    CONSTRAINT chk_cr_status  CHECK (status IN ('pending', 'accepted', 'declined', 'completed')),
    CONSTRAINT chk_cr_expert  CHECK (expert_ref LIKE '[a-z][a-z]-%' AND expert_ref NOT LIKE '% %')
);
CREATE INDEX ix_cr_account ON careerpath.consultation_requests (account_id, created_at);

-- Indexes on foreign keys used in joins.
CREATE INDEX ix_competencies_pathway  ON careerpath.competencies (pathway_id);
CREATE INDEX ix_job_postings_pathway  ON careerpath.job_postings (pathway_id, status);
CREATE INDEX ix_posting_codes_comp    ON careerpath.posting_codes (competency_id, coder_id);
CREATE INDEX ix_course_grades_course  ON careerpath.course_grades (course_id);
CREATE INDEX ix_expert_ratings_expert ON careerpath.expert_ratings (expert_code);
GO
