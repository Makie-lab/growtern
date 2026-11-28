/* =============================================================================
   05_procedures.sql — stored procedures (EXEC ...) — T-SQL
   Every write the PHP app makes goes through one of these procedures, so the
   rules of Chapter 3 are enforced inside the database, not only in PHP.
   Procedures that create a record also return its key as a one-row result
   set (column p_<name>), so PHP reads it the same way as on PostgreSQL.
   Full explanations: docs/STORED_PROCEDURES.md
   ========================================================================== */
SET NOCOUNT ON;
GO

-- Small helper: write one audit row.
CREATE PROCEDURE careerpath.sp_audit @table VARCHAR(60), @action VARCHAR(10), @key VARCHAR(200)
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO careerpath.audit_log (table_name, action, row_key) VALUES (@table, @action, LEFT(@key, 200));
END;
GO

/* =============================================================================
   PHASE 1 — job postings, weights, required levels
   ========================================================================== */

-- SP 1. Add one saved job posting (Job Posting Extraction Sheet, first columns).
CREATE PROCEDURE careerpath.sp_add_posting
    @ref VARCHAR(20), @pathway_code CHAR(2), @portal VARCHAR(40), @title VARCHAR(200), @title_keyword VARCHAR(80),
    @entry_rule VARCHAR(15), @employer VARCHAR(150), @city VARCHAR(80), @access_date DATE, @posting_date DATE,
    @saved_file VARCHAR(200), @is_bpo BIT = 0, @is_sample BIT = 0, @p_posting_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @pathway SMALLINT = (SELECT pathway_id FROM careerpath.pathways WHERE code = UPPER(@pathway_code));
    IF @pathway IS NULL THROW 50001, 'Unknown pathway code.', 1;

    BEGIN TRAN;
    DECLARE @portal_id SMALLINT = (SELECT portal_id FROM careerpath.job_portals WHERE name = @portal);
    IF @portal_id IS NULL
    BEGIN
        INSERT INTO careerpath.job_portals (name) VALUES (@portal);
        SET @portal_id = SCOPE_IDENTITY();
    END;

    INSERT INTO careerpath.job_postings (posting_ref, pathway_id, portal_id, title, title_keyword, entry_rule,
                                         employer_name, city, access_date, posting_date, saved_file, is_bpo, is_sample)
    VALUES (@ref, @pathway, @portal_id, @title, @title_keyword, @entry_rule,
            @employer, @city, @access_date, @posting_date, @saved_file, ISNULL(@is_bpo, 0), ISNULL(@is_sample, 0));
    SET @p_posting_id = SCOPE_IDENTITY();

    -- Every competency of the pathway starts as "not listed" (code 0) for the primary coder.
    INSERT INTO careerpath.posting_codes (posting_id, competency_id, coder_id, code)
    SELECT @p_posting_id, c.competency_id, cd.coder_id, 0
    FROM   careerpath.competencies c CROSS JOIN careerpath.coders cd
    WHERE  c.pathway_id = @pathway AND cd.coder_role = 'primary';

    EXEC careerpath.sp_audit 'job_postings', 'INSERT', @ref;
    COMMIT;
    IF @silent = 0 SELECT @p_posting_id AS p_posting_id;
END;
GO

-- SP 2. Record one coder's 2/1/0 codes and stated levels for a posting.
--   @codes = {"SD1": {"code": 2, "level": 3, "phrase": "working knowledge"}, ...}
CREATE PROCEDURE careerpath.sp_code_posting @posting_id INT, @coder_id SMALLINT, @codes NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @pathway SMALLINT = (SELECT pathway_id FROM careerpath.job_postings WHERE posting_id = @posting_id);
    IF @pathway IS NULL THROW 50002, 'Posting not found.', 1;
    IF ISJSON(@codes) = 0 THROW 50003, 'The codes must be a JSON object.', 1;

    DECLARE @j TABLE (code VARCHAR(3), c SMALLINT, lvl SMALLINT, phrase VARCHAR(120));
    INSERT INTO @j
    SELECT UPPER(k.[key]), JSON_VALUE(k.value, '$.code'), JSON_VALUE(k.value, '$.level'), JSON_VALUE(k.value, '$.phrase')
    FROM OPENJSON(@codes) k;

    IF EXISTS (SELECT 1 FROM @j j LEFT JOIN careerpath.competencies c ON c.code = j.code AND c.pathway_id = @pathway WHERE c.competency_id IS NULL)
        THROW 50004, 'A competency does not belong to the pathway of this posting.', 1;

    BEGIN TRAN;
    MERGE careerpath.posting_codes AS t
    USING (SELECT c.competency_id, j.c, CASE WHEN j.c = 0 THEN NULL ELSE j.lvl END AS lvl, j.phrase
           FROM @j j JOIN careerpath.competencies c ON c.code = j.code) AS s
       ON t.posting_id = @posting_id AND t.competency_id = s.competency_id AND t.coder_id = @coder_id
    WHEN MATCHED THEN UPDATE SET code = s.c, stated_level = s.lvl, stated_phrase = s.phrase
    WHEN NOT MATCHED THEN INSERT (posting_id, competency_id, coder_id, code, stated_level, stated_phrase)
                          VALUES (@posting_id, s.competency_id, @coder_id, s.c, s.lvl, s.phrase);
    DECLARE @k VARCHAR(40) = CONCAT(@posting_id, '/coder ', @coder_id);
    EXEC careerpath.sp_audit 'posting_codes', 'UPDATE', @k;
    COMMIT;
END;
GO

-- SP 3. Exclude a posting (it stays on file with the reason).
CREATE PROCEDURE careerpath.sp_exclude_posting @posting_id INT, @reason VARCHAR(300)
AS
BEGIN
    SET NOCOUNT ON;
    IF LTRIM(RTRIM(ISNULL(@reason, ''))) = '' THROW 50005, 'A reason is required to exclude a posting.', 1;
    UPDATE careerpath.job_postings SET status = 'excluded', exclusion_reason = @reason WHERE posting_id = @posting_id;
    IF @@ROWCOUNT = 0 THROW 50002, 'Posting not found.', 1;
    DECLARE @k VARCHAR(40) = CONCAT(@posting_id, ' excluded');
    EXEC careerpath.sp_audit 'job_postings', 'UPDATE', @k;
END;
GO

-- SP 4. Record the framework anchor L_fw of a competency (Section 3.6.5 step 3).
CREATE PROCEDURE careerpath.sp_set_framework_level @code CHAR(3), @level SMALLINT, @source VARCHAR(120)
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM careerpath.model_versions WHERE locked_at IS NOT NULL)
        THROW 50006, 'The model is locked; framework levels can no longer change.', 1;
    UPDATE careerpath.competencies SET framework_level = @level, framework_source = @source WHERE code = UPPER(@code);
    IF @@ROWCOUNT = 0 THROW 50007, 'Unknown competency.', 1;
    DECLARE @k VARCHAR(40) = CONCAT(UPPER(@code), ' Lfw=', @level);
    EXEC careerpath.sp_audit 'competencies', 'UPDATE', @k;
END;
GO

-- SP 5. AHP arithmetic, set-based (Sections 3.6.2 to 3.6.4).
--   Input  #ahp_f      (grp, pathway_id, competency_id, seq, f)   created by the caller
--   Output #ahp_cells  (grp, pathway_id, row_c, col_c, ratio, a)
--          #ahp_w      (grp, pathway_id, competency_id, w)
--          #ahp_stats  (grp, pathway_id, n, lambda_max, ci, cr)
--   grp lets the bootstrap compute 1,000 resamples in one pass.
CREATE PROCEDURE careerpath.sp_compute_ahp
AS
BEGIN
    SET NOCOUNT ON;
    -- r_ij = (F(i)+1)/(F(j)+1) rounded half up; a_ij = Saaty(r) if r >= 1, else 1/Saaty(1/r) (Table 3.6).
    INSERT INTO #ahp_cells (grp, pathway_id, row_c, col_c, ratio, a)
    SELECT i.grp, i.pathway_id, i.competency_id, j.competency_id, x.r,
           CASE WHEN i.competency_id = j.competency_id THEN 1.0
                WHEN x.r >= 1 THEN CAST(s1.saaty_value AS FLOAT)
                ELSE 1.0 / s2.saaty_value END
    FROM   #ahp_f i
    JOIN   #ahp_f j ON j.grp = i.grp AND j.pathway_id = i.pathway_id
    CROSS  APPLY (SELECT ROUND(CAST(i.f + 1 AS DECIMAL(18,8)) / (j.f + 1), 2) AS r,
                         ROUND(CAST(j.f + 1 AS DECIMAL(18,8)) / (i.f + 1), 2) AS inv) x
    OUTER  APPLY (SELECT saaty_value FROM careerpath.saaty_scale WHERE x.r   >= ratio_min AND (ratio_max IS NULL OR x.r   <= ratio_max)) s1
    OUTER  APPLY (SELECT saaty_value FROM careerpath.saaty_scale WHERE x.inv >= ratio_min AND (ratio_max IS NULL OR x.inv <= ratio_max)) s2;

    -- Section 3.6.3: normalise the columns, average the rows.
    ;WITH colsum AS (SELECT grp, pathway_id, col_c, SUM(a) AS cs FROM #ahp_cells GROUP BY grp, pathway_id, col_c)
    INSERT INTO #ahp_w (grp, pathway_id, competency_id, w)
    SELECT c.grp, c.pathway_id, c.row_c, AVG(c.a / s.cs)
    FROM   #ahp_cells c JOIN colsum s ON s.grp = c.grp AND s.pathway_id = c.pathway_id AND s.col_c = c.col_c
    GROUP  BY c.grp, c.pathway_id, c.row_c;

    -- Section 3.6.4: lambda_max = mean of (A·w)_i / w_i; CI = (lambda - n)/(n - 1); CR = CI/RI.
    ;WITH aw AS (
        SELECT c.grp, c.pathway_id, c.row_c, SUM(c.a * w.w) AS aw
        FROM #ahp_cells c JOIN #ahp_w w ON w.grp = c.grp AND w.pathway_id = c.pathway_id AND w.competency_id = c.col_c
        GROUP BY c.grp, c.pathway_id, c.row_c
    ), lam AS (
        SELECT aw.grp, aw.pathway_id, COUNT(*) AS n, AVG(aw.aw / w.w) AS lambda_max
        FROM aw JOIN #ahp_w w ON w.grp = aw.grp AND w.pathway_id = aw.pathway_id AND w.competency_id = aw.row_c
        GROUP BY aw.grp, aw.pathway_id
    )
    INSERT INTO #ahp_stats (grp, pathway_id, n, lambda_max, ci, cr)
    SELECT l.grp, l.pathway_id, l.n, l.lambda_max, (l.lambda_max - l.n) / (l.n - 1),
           CASE WHEN ri.ri > 0 THEN ((l.lambda_max - l.n) / (l.n - 1)) / ri.ri ELSE 0 END
    FROM lam l JOIN careerpath.random_index ri ON ri.n = l.n;
END;
GO

-- SP 6. Make a model the one the scoring engine reads.
CREATE PROCEDURE careerpath.sp_activate_model @model_id INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF EXISTS (SELECT 1 FROM careerpath.model_versions WHERE locked_at IS NOT NULL)
        THROW 50008, 'The active model is locked; another model cannot be activated.', 1;
    IF NOT EXISTS (SELECT 1 FROM careerpath.model_versions WHERE model_id = @model_id)
        THROW 50009, 'Model not found.', 1;
    BEGIN TRAN;
    UPDATE careerpath.model_versions SET is_active = 0 WHERE is_active = 1;
    UPDATE careerpath.model_versions SET is_active = 1 WHERE model_id = @model_id;
    DECLARE @k VARCHAR(40) = CONCAT(@model_id, ' activated');
    EXEC careerpath.sp_audit 'model_versions', 'UPDATE', @k;
    COMMIT;
END;
GO

-- SP 7. Build the weight model from the coded postings (Sections 3.6.1 to 3.6.7).
--   For each pathway: F(i) -> pairwise matrix (Table 3.6) -> AHP weights and CR,
--   direct-rating and equal weights, L_post, L_fw and R_i,p.
CREATE PROCEDURE careerpath.sp_build_model @notes VARCHAR(300) = NULL, @activate BIT = 1, @p_model_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF EXISTS (SELECT 1 FROM careerpath.model_versions WHERE locked_at IS NOT NULL)
        THROW 50010, 'The weights are locked because data collection has started. They cannot be rebuilt.', 1;

    CREATE TABLE #ahp_f (grp INT, pathway_id SMALLINT, competency_id SMALLINT, seq SMALLINT, f INT);
    CREATE TABLE #ahp_cells (grp INT, pathway_id SMALLINT, row_c SMALLINT, col_c SMALLINT, ratio DECIMAL(12,2), a FLOAT);
    CREATE TABLE #ahp_w (grp INT, pathway_id SMALLINT, competency_id SMALLINT, w FLOAT);
    CREATE TABLE #ahp_stats (grp INT, pathway_id SMALLINT, n INT, lambda_max FLOAT, ci FLOAT, cr FLOAT);

    INSERT INTO #ahp_f SELECT 0, pathway_id, competency_id, seq, f_score FROM careerpath.vw_posting_frequency;
    EXEC careerpath.sp_compute_ahp;

    BEGIN TRAN;
    INSERT INTO careerpath.model_versions (notes, uses_sample_data)
    VALUES (@notes, CASE WHEN EXISTS (SELECT 1 FROM careerpath.job_postings WHERE is_sample = 1 AND status = 'included') THEN 1 ELSE 0 END);
    SET @p_model_id = SCOPE_IDENTITY();

    INSERT INTO careerpath.model_pathway_stats (model_id, pathway_id, n_postings, lambda_max, consistency_index, consistency_ratio, is_consistent)
    SELECT @p_model_id, s.pathway_id, pc.n_included, s.lambda_max, s.ci, s.cr, CASE WHEN ROUND(s.cr, 6) <= 0.10 THEN 1 ELSE 0 END
    FROM #ahp_stats s JOIN careerpath.vw_posting_counts pc ON pc.pathway_id = s.pathway_id;

    INSERT INTO careerpath.model_matrix_cells (model_id, row_competency, col_competency, ratio, saaty_value)
    SELECT @p_model_id, row_c, col_c, ratio, a FROM #ahp_cells;

    INSERT INTO careerpath.model_weights (model_id, competency_id, f_score, n_listing, share, ahp_weight, dr_weight, ew_weight, l_post, l_fw, required_level)
    SELECT @p_model_id, f.competency_id, f.f_score, f.n_listing, f.share, w.w,
           (1 + 4 * f.share) / SUM(1 + 4 * f.share) OVER (PARTITION BY f.pathway_id),
           1.0 / COUNT(*) OVER (PARTITION BY f.pathway_id),
           f.l_post, c.framework_level,
           careerpath.fn_required_level(f.l_post, c.framework_level, f.n_listing)
    FROM   careerpath.vw_posting_frequency f
    JOIN   careerpath.competencies c ON c.competency_id = f.competency_id
    JOIN   #ahp_w w ON w.competency_id = f.competency_id;

    DECLARE @k VARCHAR(40) = CAST(@p_model_id AS VARCHAR(40));
    EXEC careerpath.sp_audit 'model_versions', 'INSERT', @k;
    IF @activate = 1 EXEC careerpath.sp_activate_model @p_model_id;
    COMMIT;
    IF @silent = 0 SELECT @p_model_id AS p_model_id;
END;
GO

-- SP 8. Lock the active model (done automatically at the first submission).
CREATE PROCEDURE careerpath.sp_lock_model
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE careerpath.model_versions SET locked_at = SYSUTCDATETIME() WHERE is_active = 1 AND locked_at IS NULL;
    IF @@ROWCOUNT > 0 EXEC careerpath.sp_audit 'model_versions', 'UPDATE', 'locked';
END;
GO

-- SP 9. Bootstrap weight stability (Section 3.6.4): resample each pathway's
--   postings with replacement (seeded), recompute the weights with the same
--   rules, store 95% intervals and how often the top competency / top pathway holds.
CREATE PROCEDURE careerpath.sp_run_bootstrap @model_id INT, @resamples INT = 1000, @seed INT = 20261126, @p_run_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.model_versions WHERE model_id = @model_id) THROW 50009, 'Model not found.', 1;

    CREATE TABLE #ahp_f (grp INT, pathway_id SMALLINT, competency_id SMALLINT, seq SMALLINT, f INT);
    CREATE TABLE #ahp_cells (grp INT, pathway_id SMALLINT, row_c SMALLINT, col_c SMALLINT, ratio DECIMAL(12,2), a FLOAT);
    CREATE TABLE #ahp_w (grp INT, pathway_id SMALLINT, competency_id SMALLINT, w FLOAT);
    CREATE TABLE #ahp_stats (grp INT, pathway_id SMALLINT, n INT, lambda_max FLOAT, ci FLOAT, cr FLOAT);

    -- Included postings numbered 1..N_p within each pathway.
    SELECT pathway_id, posting_id, ROW_NUMBER() OVER (PARTITION BY pathway_id ORDER BY posting_id) AS rn,
           COUNT(*) OVER (PARTITION BY pathway_id) AS n_p
    INTO   #posts
    FROM   careerpath.job_postings WHERE status = 'included';
    DECLARE @max_n INT = ISNULL((SELECT MAX(n_p) FROM #posts), 0);

    -- Draw N_p postings with replacement for every resample b (seeded, reproducible).
    SELECT p.pathway_id, b.n AS b, k.n AS k,
           1 + CAST(FLOOR(careerpath.fn_seeded_unit(@seed, CONCAT(p.pathway_id, '-', b.n, '-', k.n)) * p.n_p) AS INT) AS pick
    INTO   #draw
    FROM   (SELECT DISTINCT pathway_id, n_p FROM #posts) p
    CROSS  JOIN careerpath.fn_numbers(@resamples) b
    JOIN   careerpath.fn_numbers(@max_n) k ON k.n <= p.n_p;

    INSERT INTO #ahp_f (grp, pathway_id, competency_id, seq, f)
    SELECT b.b, c.pathway_id, c.competency_id, c.seq, ISNULL(x.f, 0)
    FROM   (SELECT DISTINCT pathway_id, b FROM #draw) b
    JOIN   careerpath.competencies c ON c.pathway_id = b.pathway_id
    LEFT   JOIN (SELECT d.b, e.competency_id, SUM(e.code) AS f
                 FROM #draw d
                 JOIN #posts p ON p.pathway_id = d.pathway_id AND p.rn = d.pick
                 JOIN careerpath.vw_posting_effective_levels e ON e.posting_id = p.posting_id
                 GROUP BY d.b, e.competency_id) x ON x.b = b.b AND x.competency_id = c.competency_id;

    EXEC careerpath.sp_compute_ahp;

    BEGIN TRAN;
    INSERT INTO careerpath.bootstrap_runs (model_id, resamples, seed) VALUES (@model_id, @resamples, @seed);
    SET @p_run_id = SCOPE_IDENTITY();

    INSERT INTO careerpath.bootstrap_weights (run_id, competency_id, ci_low, ci_high)
    SELECT DISTINCT @p_run_id, competency_id,
           PERCENTILE_CONT(0.025) WITHIN GROUP (ORDER BY w) OVER (PARTITION BY competency_id),
           PERCENTILE_CONT(0.975) WITHIN GROUP (ORDER BY w) OVER (PARTITION BY competency_id)
    FROM #ahp_w;

    -- Same top-weighted competency as the full-sample model?
    ;WITH top_full AS (
        SELECT pathway_id, competency_id FROM (
            SELECT c.pathway_id, mw.competency_id, ROW_NUMBER() OVER (PARTITION BY c.pathway_id ORDER BY mw.ahp_weight DESC, c.seq) AS rn
            FROM careerpath.model_weights mw JOIN careerpath.competencies c ON c.competency_id = mw.competency_id
            WHERE mw.model_id = @model_id) z WHERE rn = 1
    ), mx AS (SELECT grp, pathway_id, MAX(w) AS mw FROM #ahp_w GROUP BY grp, pathway_id)
    INSERT INTO careerpath.bootstrap_pathway_stability (run_id, pathway_id, top_competency_id, top_keep_pct)
    SELECT @p_run_id, t.pathway_id, t.competency_id,
           ROUND(100.0 * (SELECT COUNT(*) FROM #ahp_w w JOIN mx ON mx.grp = w.grp AND mx.pathway_id = w.pathway_id
                          WHERE w.competency_id = t.competency_id AND w.w = mx.mw) / @resamples, 2)
    FROM top_full t;

    -- Same top pathway for each validation profile?
    ;WITH sc AS (
        SELECT vp.respondent_uuid, w.grp, w.pathway_id, SUM(w.w * acs.c_score) AS s
        FROM careerpath.validation_profiles vp
        JOIN careerpath.assessments a ON a.respondent_uuid = vp.respondent_uuid
        JOIN careerpath.assessment_competency_scores acs ON acs.assessment_id = a.assessment_id
        JOIN #ahp_w w ON w.competency_id = acs.competency_id
        GROUP BY vp.respondent_uuid, w.grp, w.pathway_id
    ), tops AS (
        SELECT respondent_uuid, grp, pathway_id FROM (
            SELECT sc.*, ROW_NUMBER() OVER (PARTITION BY respondent_uuid, grp ORDER BY s DESC, pathway_id) AS rn FROM sc) z
        WHERE rn = 1
    )
    INSERT INTO careerpath.bootstrap_profile_stability (run_id, respondent_uuid, keep_pct)
    SELECT @p_run_id, t.respondent_uuid, ROUND(100.0 * SUM(CASE WHEN t.pathway_id = a.top_pathway_id THEN 1 ELSE 0 END) / @resamples, 2)
    FROM tops t JOIN careerpath.assessments a ON a.respondent_uuid = t.respondent_uuid
    GROUP BY t.respondent_uuid;

    DECLARE @k VARCHAR(40) = CAST(@p_run_id AS VARCHAR(40));
    EXEC careerpath.sp_audit 'bootstrap_runs', 'INSERT', @k;
    COMMIT;
    IF @silent = 0 SELECT @p_run_id AS p_run_id;
END;
GO

-- SP 10. Mark a learning resource as checked (or retire it).
CREATE PROCEDURE careerpath.sp_verify_resource @resource_id INT, @checked_on DATE = NULL, @active BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    IF EXISTS (SELECT 1 FROM careerpath.model_versions WHERE locked_at IS NOT NULL)
        THROW 50011, 'The resource list is fixed during data collection (Section 3.5, Step 4).', 1;
    UPDATE careerpath.learning_resources SET checked_on = ISNULL(@checked_on, CAST(SYSUTCDATETIME() AS DATE)), is_active = @active
    WHERE resource_id = @resource_id;
    IF @@ROWCOUNT = 0 THROW 50012, 'Resource not found.', 1;
    DECLARE @k VARCHAR(40) = CAST(@resource_id AS VARCHAR(40));
    EXEC careerpath.sp_audit 'learning_resources', 'UPDATE', @k;
END;
GO

/* =============================================================================
   PHASE 2 — respondents (Questionnaire A)
   ========================================================================== */

-- SP 11. Create an account (password is hashed by PHP with password_hash()).
CREATE PROCEDURE careerpath.sp_register_account
    @email VARCHAR(150), @display_name VARCHAR(80), @password_hash VARCHAR(255), @role VARCHAR(10) = 'respondent',
    @p_account_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET @email = LOWER(LTRIM(RTRIM(@email)));
    IF EXISTS (SELECT 1 FROM careerpath.accounts WHERE email = @email)
        THROW 50013, 'An account with this e-mail already exists.', 1;
    INSERT INTO careerpath.accounts (email, display_name, password_hash, role)
    VALUES (@email, LTRIM(RTRIM(@display_name)), @password_hash, @role);
    SET @p_account_id = SCOPE_IDENTITY();
    DECLARE @k VARCHAR(40) = CAST(@p_account_id AS VARCHAR(40));
    EXEC careerpath.sp_audit 'accounts', 'INSERT', @k;
    IF @silent = 0 SELECT @p_account_id AS p_account_id;
END;
GO

CREATE PROCEDURE careerpath.sp_record_login @account_id INT
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE careerpath.accounts SET last_login_at = SYSUTCDATETIME() WHERE account_id = @account_id;
END;
GO

-- SP 12. Consent screen: two required boxes and the optional expert-review box.
CREATE PROCEDURE careerpath.sp_give_consent
    @account_id INT, @eligible BIT, @participate BIT, @expert_review BIT, @p_uuid UNIQUEIDENTIFIER = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT (@eligible = 1 AND @participate = 1) THROW 50014, 'Both required boxes must be checked to take part.', 1;
    IF EXISTS (SELECT 1 FROM careerpath.respondents WHERE account_id = @account_id)
        UPDATE careerpath.respondents SET consent_expert_review = ISNULL(@expert_review, 0) WHERE account_id = @account_id;
    ELSE
        INSERT INTO careerpath.respondents (account_id, consent_eligible, consent_participate, consent_expert_review)
        VALUES (@account_id, @eligible, @participate, ISNULL(@expert_review, 0));
    SET @p_uuid = (SELECT respondent_uuid FROM careerpath.respondents WHERE account_id = @account_id);
    DECLARE @k VARCHAR(40) = CAST(@p_uuid AS VARCHAR(40));
    EXEC careerpath.sp_audit 'respondents', 'INSERT', @k;
    IF @silent = 0 SELECT @p_uuid AS p_uuid;
END;
GO

-- Guard used by the save procedures: answers cannot change after submission.
CREATE PROCEDURE careerpath.sp_assert_editable @uuid UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.respondents WHERE respondent_uuid = @uuid)
        THROW 50015, 'Respondent not found. Please give consent first.', 1;
    IF EXISTS (SELECT 1 FROM careerpath.assessments WHERE respondent_uuid = @uuid)
        THROW 50016, 'Parts I to IV were already submitted and can no longer be changed.', 1;
END;
GO

-- SP 13. Part I.
CREATE PROCEDURE careerpath.sp_save_demographics
    @uuid UNIQUEIDENTIFIER, @status VARCHAR(15), @grad_month SMALLINT, @grad_year SMALLINT, @job_pathway VARCHAR(12) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    EXEC careerpath.sp_assert_editable @uuid;
    UPDATE careerpath.respondents
       SET respondent_status   = @status,
           grad_month          = @grad_month,
           grad_year           = @grad_year,
           current_job_pathway = CASE WHEN @status = 'fresh_graduate' THEN NULLIF(@job_pathway, '') END
     WHERE respondent_uuid = @uuid;
END;
GO

-- SP 14. Part II: comma-separated checked codes (e.g. 'C1,C9,S1') and the two "Others" rows.
CREATE PROCEDURE careerpath.sp_save_survey @uuid UNIQUEIDENTIFIER, @items VARCHAR(200), @other_challenge VARCHAR(300), @other_strategy VARCHAR(300)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC careerpath.sp_assert_editable @uuid;
    BEGIN TRAN;
    DELETE FROM careerpath.respondent_survey_checks WHERE respondent_uuid = @uuid;
    INSERT INTO careerpath.respondent_survey_checks (respondent_uuid, item_code)
    SELECT DISTINCT @uuid, UPPER(LTRIM(RTRIM(value))) FROM STRING_SPLIT(ISNULL(@items, ''), ',') WHERE LTRIM(RTRIM(value)) <> '';
    UPDATE careerpath.respondents
       SET other_challenge = NULLIF(LTRIM(RTRIM(@other_challenge)), ''),
           other_strategy  = NULLIF(LTRIM(RTRIM(@other_strategy)), ''),
           part2_completed_at = SYSUTCDATETIME()
     WHERE respondent_uuid = @uuid;
    COMMIT;
END;
GO

-- SP 15. Part III: {"SD1": 4, "SD2": 3, ...}. All 22 are required.
CREATE PROCEDURE careerpath.sp_save_self_ratings @uuid UNIQUEIDENTIFIER, @ratings NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC careerpath.sp_assert_editable @uuid;
    IF ISJSON(@ratings) = 0 THROW 50017, 'The ratings must be a JSON object.', 1;
    DECLARE @missing VARCHAR(200) =
        (SELECT STRING_AGG(c.code, ', ') WITHIN GROUP (ORDER BY c.competency_id)
         FROM careerpath.competencies c WHERE NOT EXISTS (SELECT 1 FROM OPENJSON(@ratings) j WHERE UPPER(j.[key] COLLATE DATABASE_DEFAULT) = c.code));
    IF @missing IS NOT NULL
    BEGIN
        DECLARE @msg NVARCHAR(300) = CONCAT('Please rate every competency. Missing: ', @missing);
        THROW 50018, @msg, 1;
    END;
    BEGIN TRAN;
    DELETE FROM careerpath.self_ratings WHERE respondent_uuid = @uuid;
    INSERT INTO careerpath.self_ratings (respondent_uuid, competency_id, rating)
    SELECT @uuid, c.competency_id, CAST(j.value AS SMALLINT)
    FROM OPENJSON(@ratings) j JOIN careerpath.competencies c ON c.code = UPPER(j.[key] COLLATE DATABASE_DEFAULT);
    COMMIT;
END;
GO

-- SP 16. Part IV: {"1": "1.50", "2": "not_yet", "3": "not_passed", ...}, keyed by course number.
CREATE PROCEDURE careerpath.sp_save_grades @uuid UNIQUEIDENTIFIER, @grades NVARCHAR(MAX), @confirmed BIT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    EXEC careerpath.sp_assert_editable @uuid;
    IF ISNULL(@confirmed, 0) = 0 THROW 50019, 'Please confirm that you copied your grades from your official grade record.', 1;
    IF ISJSON(@grades) = 0 THROW 50020, 'The grades must be a JSON object.', 1;
    DECLARE @missing VARCHAR(200) =
        (SELECT STRING_AGG(CAST(co.course_no AS VARCHAR(3)), ', ') WITHIN GROUP (ORDER BY co.course_no)
         FROM careerpath.courses co
         WHERE ISNULL((SELECT j.value FROM OPENJSON(@grades) j WHERE j.[key] COLLATE DATABASE_DEFAULT = CAST(co.course_no AS VARCHAR(3))), '') = '');
    IF @missing IS NOT NULL
    BEGIN
        DECLARE @msg NVARCHAR(300) = CONCAT('Please answer every course. Missing course no.: ', @missing);
        THROW 50021, @msg, 1;
    END;
    BEGIN TRAN;
    DELETE FROM careerpath.course_grades WHERE respondent_uuid = @uuid;
    INSERT INTO careerpath.course_grades (respondent_uuid, course_id, grade_status, pup_grade)
    SELECT @uuid, co.course_id,
           CASE WHEN j.value IN ('not_yet', 'not_passed') THEN j.value ELSE 'graded' END,
           CASE WHEN j.value IN ('not_yet', 'not_passed') THEN NULL ELSE CAST(j.value AS DECIMAL(3,2)) END
    FROM careerpath.courses co JOIN OPENJSON(@grades) j ON j.[key] COLLATE DATABASE_DEFAULT = CAST(co.course_no AS VARCHAR(3));
    UPDATE careerpath.respondents SET grades_confirmed = 1 WHERE respondent_uuid = @uuid;
    COMMIT;
END;
GO

-- SP 17. Submit Part IV: the scoring engine (Section 3.6.6).
--   Stores A, G, C, R, deficit and weighted gap per competency, then S_p under
--   AHP, DR and EW weights, the input baselines and the 30/70 grade-weight
--   checks, and RF_p for AHP. Locks the model at the first submission.
CREATE PROCEDURE careerpath.sp_submit_assessment @uuid UNIQUEIDENTIFIER, @p_assessment_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @model INT = careerpath.fn_active_model();
    IF @model IS NULL THROW 50022, 'No active weight model. The researchers must build it first.', 1;
    EXEC careerpath.sp_assert_editable @uuid;
    IF NOT EXISTS (SELECT 1 FROM careerpath.vw_respondent_progress
                   WHERE respondent_uuid = @uuid AND part1_done = 1 AND part2_done = 1 AND part3_done = 1 AND part4_done = 1)
        THROW 50023, 'Please finish Parts I to IV before submitting.', 1;

    -- Composite scores for every variant (FULL, SELF, GRADE, G30, G70).
    CREATE TABLE #sc (variant VARCHAR(5), competency_id SMALLINT, a FLOAT, g FLOAT, c FLOAT);
    INSERT INTO #sc SELECT 'FULL',  * FROM careerpath.fn_competency_scores(@uuid, 'FULL', 0.5);
    INSERT INTO #sc SELECT 'SELF',  * FROM careerpath.fn_competency_scores(@uuid, 'SELF', 0.5);
    INSERT INTO #sc SELECT 'GRADE', * FROM careerpath.fn_competency_scores(@uuid, 'GRADE', 0.5);
    INSERT INTO #sc SELECT 'G30',   * FROM careerpath.fn_competency_scores(@uuid, 'FULL', 0.3);
    INSERT INTO #sc SELECT 'G70',   * FROM careerpath.fn_competency_scores(@uuid, 'FULL', 0.7);

    -- Recommended pathway = highest AHP match score (ties: pathway display order).
    DECLARE @top SMALLINT = (
        SELECT TOP (1) c.pathway_id
        FROM #sc s
        JOIN careerpath.competencies c ON c.competency_id = s.competency_id
        JOIN careerpath.model_weights mw ON mw.model_id = @model AND mw.competency_id = s.competency_id
        JOIN careerpath.pathways p ON p.pathway_id = c.pathway_id
        WHERE s.variant = 'FULL'
        GROUP BY c.pathway_id, p.display_order
        ORDER BY ROUND(SUM(mw.ahp_weight * s.c), 6) DESC, p.display_order);

    BEGIN TRAN;
    EXEC careerpath.sp_lock_model;

    INSERT INTO careerpath.assessments (respondent_uuid, model_id, top_pathway_id, is_straightline)
    VALUES (@uuid, @model, @top,
            CASE WHEN EXISTS (SELECT 1 FROM careerpath.vw_straightline_flags WHERE respondent_uuid = @uuid) THEN 1 ELSE 0 END);
    SET @p_assessment_id = SCOPE_IDENTITY();

    INSERT INTO careerpath.assessment_competency_scores
           (assessment_id, competency_id, a_score, g_score, c_score, required_level, deficit, weighted_gap)
    SELECT @p_assessment_id, s.competency_id, s.a, s.g, s.c, mw.required_level,
           CASE WHEN mw.required_level - s.c > 0 THEN mw.required_level - s.c ELSE 0 END,
           mw.ahp_weight * CASE WHEN mw.required_level - s.c > 0 THEN mw.required_level - s.c ELSE 0 END
    FROM #sc s JOIN careerpath.model_weights mw ON mw.model_id = @model AND mw.competency_id = s.competency_id
    WHERE s.variant = 'FULL';

    INSERT INTO careerpath.assessment_pathway_scores (assessment_id, pathway_id, method, match_score, requirement_fit)
    SELECT @p_assessment_id, c.pathway_id, m.method,
           SUM(CASE m.weight WHEN 'AHP' THEN mw.ahp_weight WHEN 'DR' THEN mw.dr_weight ELSE mw.ew_weight END * s.c),
           CASE WHEN m.method = 'AHP'
                THEN 100 * SUM(mw.ahp_weight * CASE WHEN s.c / mw.required_level < 1 THEN s.c / mw.required_level ELSE 1 END) END
    FROM  (VALUES ('AHP','FULL','AHP'), ('DR','FULL','DR'), ('EW','FULL','EW'),
                  ('AHP_SELF','SELF','AHP'), ('AHP_GRADE','GRADE','AHP'),
                  ('AHP_G30','G30','AHP'), ('AHP_G70','G70','AHP')) AS m(method, variant, weight)
    JOIN   #sc s ON s.variant = m.variant
    JOIN   careerpath.competencies c ON c.competency_id = s.competency_id
    JOIN   careerpath.model_weights mw ON mw.model_id = @model AND mw.competency_id = s.competency_id
    GROUP  BY c.pathway_id, m.method;

    DECLARE @k VARCHAR(40) = CAST(@p_assessment_id AS VARCHAR(40));
    EXEC careerpath.sp_audit 'assessments', 'INSERT', @k;
    COMMIT;
    IF @silent = 0 SELECT @p_assessment_id AS p_assessment_id;
END;
GO

-- SP 18. The respondent opened the results page (Part V is allowed after this).
CREATE PROCEDURE careerpath.sp_mark_results_viewed @uuid UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE careerpath.assessments SET results_viewed_at = ISNULL(results_viewed_at, SYSUTCDATETIME()) WHERE respondent_uuid = @uuid;
END;
GO

-- SP 19. Part V: SUS items 1-10 and item 11, only after the results were viewed.
CREATE PROCEDURE careerpath.sp_save_sus @uuid UNIQUEIDENTIFIER, @responses NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.assessments WHERE respondent_uuid = @uuid AND results_viewed_at IS NOT NULL)
        THROW 50024, 'Part V is answered only after you have viewed your results.', 1;
    IF ISJSON(@responses) = 0 THROW 50025, 'The responses must be a JSON object.', 1;
    DECLARE @missing VARCHAR(100) =
        (SELECT STRING_AGG(CAST(si.item_no AS VARCHAR(3)), ', ') WITHIN GROUP (ORDER BY si.item_no)
         FROM careerpath.sus_items si
         WHERE ISNULL((SELECT j.value FROM OPENJSON(@responses) j WHERE j.[key] COLLATE DATABASE_DEFAULT = CAST(si.item_no AS VARCHAR(3))), '') = '');
    IF @missing IS NOT NULL
    BEGIN
        DECLARE @msg NVARCHAR(200) = CONCAT('Please answer every item. Missing: ', @missing);
        THROW 50026, @msg, 1;
    END;
    BEGIN TRAN;
    MERGE careerpath.sus_responses AS t
    USING (SELECT si.item_no, CAST(j.value AS SMALLINT) AS response
           FROM careerpath.sus_items si JOIN OPENJSON(@responses) j ON j.[key] COLLATE DATABASE_DEFAULT = CAST(si.item_no AS VARCHAR(3))) AS s
       ON t.respondent_uuid = @uuid AND t.item_no = s.item_no
    WHEN MATCHED THEN UPDATE SET response = s.response, answered_at = SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT (respondent_uuid, item_no, response) VALUES (@uuid, s.item_no, s.response);
    COMMIT;
END;
GO

-- SP 20. Right to withdraw (RA 10173): remove all answers of one respondent.
CREATE PROCEDURE careerpath.sp_withdraw_respondent @uuid UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRAN;
    DELETE FROM careerpath.bootstrap_profile_stability WHERE respondent_uuid = @uuid;
    DELETE FROM careerpath.validation_profiles WHERE respondent_uuid = @uuid;   -- cascades to expert_ratings
    DELETE FROM careerpath.respondents WHERE respondent_uuid = @uuid;           -- cascades to every answer table
    EXEC careerpath.sp_audit 'respondents', 'DELETE', 'withdrawn';
    COMMIT;
END;
GO

/* =============================================================================
   PHASE 3 — validation (Questionnaires B and C)
   ========================================================================== */

-- SP 21. Register a field expert after screening (Questionnaire B, Section 1).
CREATE PROCEDURE careerpath.sp_register_expert
    @code VARCHAR(3), @has_bsit BIT, @experience_band VARCHAR(5), @pathway_code CHAR(2), @job_title VARCHAR(100),
    @has_conflict BIT, @consent BIT, @confidentiality BIT, @replaces VARCHAR(3) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @has_bsit = 0 OR @has_conflict = 1 OR @experience_band NOT IN ('3-5', '6-10', '10+')
        THROW 50027, 'Not eligible: an expert needs a BSIT degree, at least 3 years of experience, and no conflict of interest.', 1;
    IF NOT (@consent = 1 AND @confidentiality = 1)
        THROW 50028, 'The consent and the confidentiality undertaking must both be signed.', 1;
    DECLARE @pathway SMALLINT = (SELECT pathway_id FROM careerpath.pathways WHERE code = UPPER(@pathway_code));
    IF @pathway IS NULL THROW 50001, 'Unknown pathway code.', 1;
    INSERT INTO careerpath.experts (expert_code, has_bsit, experience_band, pathway_id, job_title,
                                    has_conflict, consent_signed, confidentiality_signed, replaces_expert)
    VALUES (UPPER(@code), @has_bsit, @experience_band, @pathway, @job_title, @has_conflict, @consent, @confidentiality, UPPER(@replaces));
    DECLARE @k VARCHAR(40) = UPPER(@code);
    EXEC careerpath.sp_audit 'experts', 'INSERT', @k;
END;
GO

-- SP 22. (Re)build the block plan: split P01..P30 into blocks for the panel size
--   and give expert e blocks e, e+1, e+2 (cyclic). Ratings already returned are kept.
CREATE PROCEDURE careerpath.sp_build_block_plan @panel_size INT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.fn_block_sizes(@panel_size)) THROW 50029, 'The panel must have 5 to 8 experts.', 1;

    BEGIN TRAN;
    UPDATE vp SET block_no = (SELECT MIN(b.block_no) FROM careerpath.fn_block_sizes(@panel_size) b
                              WHERE CAST(SUBSTRING(vp.profile_code, 2, 2) AS INT) <= b.last_code)
    FROM careerpath.validation_profiles vp;

    DELETE FROM careerpath.expert_block_assignments;
    DECLARE @n_active INT = (SELECT COUNT(*) FROM careerpath.experts WHERE status = 'active');
    IF @n_active = @panel_size
        INSERT INTO careerpath.expert_block_assignments (expert_code, block_no)
        SELECT e.expert_code, ((e.rn - 1 + k.k) % @panel_size) + 1
        FROM (SELECT expert_code, ROW_NUMBER() OVER (ORDER BY CAST(SUBSTRING(expert_code, 2, 2) AS INT)) AS rn
              FROM careerpath.experts WHERE status = 'active') e
        CROSS JOIN (VALUES (0), (1), (2)) k(k);
    ELSE
    BEGIN
        DECLARE @note NVARCHAR(200) = CONCAT('Blocks built for ', @panel_size, ' experts; ', @n_active, ' active experts registered. Assign experts when the panel is complete.');
        PRINT @note;
    END;
    UPDATE careerpath.validation_selections SET panel_size = @panel_size;
    DECLARE @k VARCHAR(40) = CONCAT('panel ', @panel_size);
    EXEC careerpath.sp_audit 'expert_block_assignments', 'UPDATE', @k;
    COMMIT;
END;
GO

-- SP 23. Select the 30 validation profiles (Questionnaire C, Section 1).
--   About 15 per group, at least 10 from each, random within group (seeded),
--   codes P01..P30 in random order, redrawn until every block mixes groups.
CREATE PROCEDURE careerpath.sp_select_validation_profiles
    @seed INT, @panel_size INT = 6, @use_demo BIT = 0, @p_selection_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.fn_block_sizes(@panel_size)) THROW 50029, 'The panel must have 5 to 8 experts.', 1;
    IF EXISTS (SELECT 1 FROM careerpath.expert_ratings) THROW 50030, 'Expert ratings already exist; the profiles cannot be selected again.', 1;

    DECLARE @g INT, @f INT, @msg NVARCHAR(300);
    SELECT @g = SUM(CASE WHEN respondent_status = 'graduating' THEN 1 ELSE 0 END),
           @f = SUM(CASE WHEN respondent_status = 'fresh_graduate' THEN 1 ELSE 0 END)
    FROM careerpath.vw_validation_pool WHERE is_demo = @use_demo;
    SELECT @g = ISNULL(@g, 0), @f = ISNULL(@f, 0);
    IF @g < 10 OR @f < 10
    BEGIN
        SET @msg = CONCAT('Recruitment continues: ', @g, ' graduating and ', @f, ' fresh-graduate eligible profiles (at least 10 each needed).');
        THROW 50031, @msg, 1;
    END;
    IF @g + @f < 30
    BEGIN
        SET @msg = CONCAT('Recruitment continues: only ', @g + @f, ' eligible profiles (30 needed). Gaps are never filled with invented profiles.');
        THROW 50032, @msg, 1;
    END;

    DECLARE @take_g INT = CASE WHEN @g < 15 THEN @g ELSE 15 END, @take_f INT = CASE WHEN @f < 15 THEN @f ELSE 15 END;
    DECLARE @rest INT = 30 - @take_g - @take_f;
    IF @rest > 0
    BEGIN
        IF @g > @take_g SET @take_g += CASE WHEN @rest < @g - @take_g THEN @rest ELSE @g - @take_g END;
        SET @take_f = 30 - @take_g;
    END;

    -- Pool in a fixed order; a seeded random number per row.
    SELECT respondent_uuid, respondent_status AS grp,
           careerpath.fn_seeded_unit(@seed, CONCAT('pick-', ROW_NUMBER() OVER (ORDER BY respondent_status, respondent_uuid))) AS rnd
    INTO   #pool
    FROM   careerpath.vw_validation_pool WHERE is_demo = @use_demo;

    SELECT p.respondent_uuid, p.grp, ROW_NUMBER() OVER (ORDER BY p.grp, p.rnd) AS pick_no, CAST(NULL AS INT) AS code_no
    INTO   #picked
    FROM  (SELECT *, ROW_NUMBER() OVER (PARTITION BY grp ORDER BY rnd) AS rn FROM #pool) p
    WHERE (p.grp = 'graduating' AND p.rn <= @take_g) OR (p.grp = 'fresh_graduate' AND p.rn <= @take_f);

    -- Random code order; redraw until every block contains both groups.
    DECLARE @draws INT = 0, @ok BIT = 0;
    WHILE @ok = 0 AND @draws < 500
    BEGIN
        SET @draws += 1;
        UPDATE t SET code_no = x.rn
        FROM #picked t
        JOIN (SELECT respondent_uuid, ROW_NUMBER() OVER (ORDER BY careerpath.fn_seeded_unit(@seed, CONCAT('code-', @draws, '-', pick_no))) AS rn
              FROM #picked) x ON x.respondent_uuid = t.respondent_uuid;
        IF NOT EXISTS (
            SELECT bl.block_no FROM #picked t
            CROSS APPLY (SELECT MIN(b.block_no) AS block_no FROM careerpath.fn_block_sizes(@panel_size) b WHERE t.code_no <= b.last_code) bl
            GROUP BY bl.block_no
            HAVING SUM(CASE WHEN t.grp = 'graduating' THEN 1 ELSE 0 END) = 0 OR SUM(CASE WHEN t.grp = 'fresh_graduate' THEN 1 ELSE 0 END) = 0)
            SET @ok = 1;
    END;

    BEGIN TRAN;
    DELETE FROM careerpath.validation_selections;   -- cascades to validation_profiles
    INSERT INTO careerpath.validation_selections (seed, panel_size, code_draws) VALUES (@seed, @panel_size, @draws);
    SET @p_selection_id = SCOPE_IDENTITY();
    INSERT INTO careerpath.validation_profiles (profile_code, selection_id, respondent_uuid, block_no)
    SELECT 'P' + RIGHT('0' + CAST(code_no AS VARCHAR(2)), 2), @p_selection_id, respondent_uuid, 1 FROM #picked;
    EXEC careerpath.sp_build_block_plan @panel_size;
    DECLARE @k VARCHAR(60) = CONCAT(@p_selection_id, ' seed ', @seed);
    EXEC careerpath.sp_audit 'validation_selections', 'INSERT', @k;
    COMMIT;
    IF @silent = 0 SELECT @p_selection_id AS p_selection_id;
END;
GO

-- SP 24. One grading row of the Expert Profile Grading Form (four ratings).
CREATE PROCEDURE careerpath.sp_record_expert_rating
    @profile CHAR(3), @expert VARCHAR(3), @sd SMALLINT, @ts SMALLINT, @sa SMALLINT, @da SMALLINT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF NOT EXISTS (SELECT 1 FROM careerpath.vw_expert_assignments WHERE expert_code = UPPER(@expert) AND profile_code = UPPER(@profile))
        THROW 50033, 'This expert is not assigned to this profile (or is not active).', 1;
    BEGIN TRAN;
    MERGE careerpath.expert_ratings AS t
    USING (VALUES (1, @sd), (2, @ts), (3, @sa), (4, @da)) AS s(pathway_id, rating)
       ON t.profile_code = UPPER(@profile) AND t.expert_code = UPPER(@expert) AND t.pathway_id = s.pathway_id
    WHEN MATCHED THEN UPDATE SET rating = s.rating, recorded_at = SYSUTCDATETIME()
    WHEN NOT MATCHED THEN INSERT (profile_code, expert_code, pathway_id, rating) VALUES (UPPER(@profile), UPPER(@expert), s.pathway_id, s.rating);
    DECLARE @k VARCHAR(40) = UPPER(@profile) + '/' + UPPER(@expert);
    EXEC careerpath.sp_audit 'expert_ratings', 'INSERT', @k;
    COMMIT;
END;
GO

-- SP 25. Dropout: a replacement expert takes over the same blocks.
CREATE PROCEDURE careerpath.sp_replace_expert
    @old VARCHAR(3), @new VARCHAR(3), @has_bsit BIT, @experience_band VARCHAR(5), @pathway_code CHAR(2),
    @job_title VARCHAR(100), @has_conflict BIT, @consent BIT, @confidentiality BIT
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRAN;
    EXEC careerpath.sp_register_expert @new, @has_bsit, @experience_band, @pathway_code, @job_title, @has_conflict, @consent, @confidentiality, @old;
    UPDATE careerpath.experts SET status = 'withdrawn' WHERE expert_code = UPPER(@old);
    UPDATE careerpath.expert_block_assignments SET expert_code = UPPER(@new) WHERE expert_code = UPPER(@old);
    DECLARE @k VARCHAR(40) = UPPER(@old) + ' replaced by ' + UPPER(@new);
    EXEC careerpath.sp_audit 'experts', 'UPDATE', @k;
    COMMIT;
END;
GO

/* =============================================================================
   RETENTION
   ========================================================================== */

-- SP 26. Delete every study record after the study (consent statement).
CREATE PROCEDURE careerpath.sp_purge_study_data @confirm VARCHAR(30)
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF ISNULL(@confirm, '') <> 'DELETE ALL STUDY DATA' THROW 50034, 'Type DELETE ALL STUDY DATA to confirm.', 1;
    BEGIN TRAN;
    DELETE FROM careerpath.expert_ratings;
    DELETE FROM careerpath.expert_block_assignments;
    DELETE FROM careerpath.validation_selections;
    DELETE FROM careerpath.experts;
    DELETE FROM careerpath.bootstrap_profile_stability;
    DELETE FROM careerpath.respondents;
    DELETE FROM careerpath.accounts WHERE role = 'respondent';
    DELETE FROM careerpath.job_postings;
    DELETE FROM careerpath.web_sessions;
    EXEC careerpath.sp_audit 'ALL', 'DELETE', 'retention purge';
    COMMIT;
END;
GO

/* ---------------------------------------------------------------------------
   Web sessions (PHP session handler in src/bootstrap.php). The app passes the
   session cookie; only its SHA-256 hash is stored or compared.
   ------------------------------------------------------------------------ */

-- SP 30. Read a session; returns no row when it does not exist or has expired.
CREATE PROCEDURE careerpath.sp_session_read @session_id VARCHAR(256)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT session_data AS p_session_data
    FROM   careerpath.web_sessions
    WHERE  session_hash = HASHBYTES('SHA2_256', @session_id) AND expires_at > SYSUTCDATETIME();
END;
GO

-- SP 31. Save a session and extend its lifetime (upsert).
CREATE PROCEDURE careerpath.sp_session_write @session_id VARCHAR(256), @session_data NVARCHAR(MAX), @lifetime_seconds INT = 7200
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    IF @lifetime_seconds IS NULL OR @lifetime_seconds NOT BETWEEN 60 AND 604800
        THROW 50040, 'Session lifetime must be between 1 minute and 7 days.', 1;
    DECLARE @h BINARY(32) = HASHBYTES('SHA2_256', @session_id), @now DATETIME2(0) = SYSUTCDATETIME();
    MERGE careerpath.web_sessions WITH (HOLDLOCK) AS t
    USING (SELECT @h AS session_hash) AS s ON t.session_hash = s.session_hash
    WHEN MATCHED THEN UPDATE SET session_data = ISNULL(@session_data, N''), last_seen_at = @now,
                                 expires_at = DATEADD(SECOND, @lifetime_seconds, @now)
    WHEN NOT MATCHED THEN INSERT (session_hash, session_data, created_at, last_seen_at, expires_at)
                          VALUES (@h, ISNULL(@session_data, N''), @now, @now, DATEADD(SECOND, @lifetime_seconds, @now));
END;
GO

-- SP 32. Sign-out / session id change: delete one session.
CREATE PROCEDURE careerpath.sp_session_destroy @session_id VARCHAR(256)
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM careerpath.web_sessions WHERE session_hash = HASHBYTES('SHA2_256', @session_id);
END;
GO

-- SP 33. Remove expired sessions; returns how many were removed.
CREATE PROCEDURE careerpath.sp_session_gc
AS
BEGIN
    SET NOCOUNT ON;
    DELETE FROM careerpath.web_sessions WHERE expires_at <= SYSUTCDATETIME();
    SELECT @@ROWCOUNT AS p_removed;
END;
GO

/* ---------------------------------------------------------------------------
   Expert consultation requests (GrowTern feature outside the study).
   ------------------------------------------------------------------------ */

-- SP 34. A signed-in user asks a listed practitioner for a consultation.
CREATE PROCEDURE careerpath.sp_request_consultation
    @account_id INT, @expert_ref VARCHAR(40), @pathway_code CHAR(2), @preferred_mode VARCHAR(10), @message NVARCHAR(2000),
    @p_request_id INT = NULL OUTPUT, @silent BIT = 0
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @pathway SMALLINT = (SELECT pathway_id FROM careerpath.pathways WHERE code = UPPER(@pathway_code));
    IF @pathway IS NULL THROW 50041, 'Unknown pathway.', 1;
    IF NOT EXISTS (SELECT 1 FROM careerpath.accounts WHERE account_id = @account_id) THROW 50042, 'Please sign in first.', 1;
    IF (SELECT COUNT(*) FROM careerpath.consultation_requests
        WHERE account_id = @account_id AND created_at > DATEADD(DAY, -1, SYSUTCDATETIME())) >= 5
        THROW 50043, 'You can send up to five requests a day.', 1;
    INSERT INTO careerpath.consultation_requests (account_id, expert_ref, pathway_id, preferred_mode, message)
    VALUES (@account_id, @expert_ref, @pathway, @preferred_mode, LTRIM(RTRIM(@message)));
    SET @p_request_id = SCOPE_IDENTITY();
    DECLARE @k VARCHAR(40) = CONCAT('request ', @p_request_id);
    EXEC careerpath.sp_audit 'consultation_requests', 'INSERT', @k;
    IF @silent = 0 SELECT @p_request_id AS p_request_id;
END;
GO

