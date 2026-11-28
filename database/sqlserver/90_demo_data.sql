/* =============================================================================
   90_demo_data.sql — OPTIONAL synthetic data for the defense demonstration (T-SQL)

   !!  Everything created here is SAMPLE data. Postings are flagged
   !!  is_sample = 1 and respondents is_demo = 1. The paper forbids filling the
   !!  study with invented profiles (Questionnaire C, Section 1), so run
   !!  EXEC careerpath.sp_purge_demo_data; before real data collection and
   !!  replace the sample postings with the coded job-posting workbook.

   Demo logins:  researcher@demo.local / Researcher!2026
                 demo001@demo.local ... demo060@demo.local / demo1234
   ========================================================================== */
SET NOCOUNT ON;
GO

-- D1. 38 sample postings per pathway, coded by the primary coder; 5 per pathway
--     also coded by the second coder (about 90% agreement).
CREATE PROCEDURE careerpath.sp_seed_sample_postings @per_pathway INT = 38, @seed INT = 11
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @r FLOAT = RAND(@seed);
    DECLARE @c1 SMALLINT = (SELECT MIN(coder_id) FROM careerpath.coders WHERE coder_role = 'primary');
    DECLARE @c2 SMALLINT = (SELECT MIN(coder_id) FROM careerpath.coders WHERE coder_role = 'second');
    DECLARE @pid SMALLINT = 1, @code CHAR(2), @i INT, @id INT, @ref VARCHAR(20), @title VARCHAR(200), @kw VARCHAR(80),
            @codes NVARCHAR(MAX), @codes2 NVARCHAR(MAX), @seq INT, @ccode CHAR(3), @v INT, @lvl INT, @prob FLOAT, @v2 INT,
            @portal VARCHAR(40), @rule VARCHAR(15), @emp VARCHAR(150), @acc DATE, @pd DATE, @file VARCHAR(200), @bpo BIT;

    WHILE @pid <= 4
    BEGIN
        SET @code = (SELECT code FROM careerpath.pathways WHERE pathway_id = @pid);
        SET @i = 1;
        WHILE @i <= @per_pathway
        BEGIN
            SELECT @title = t.title, @kw = t.kw FROM (VALUES
                ('SD',0,'Junior Software Developer','software developer'),('SD',1,'Junior Web Developer','web developer'),
                ('SD',2,'Associate Programmer','programmer'),('SD',3,'Junior Full-Stack Developer','full-stack'),('SD',4,'Junior Mobile Developer (Flutter)','mobile'),
                ('TS',0,'IT Support Associate','IT support'),('TS',1,'Technical Support Representative','technical support'),
                ('TS',2,'Help Desk Analyst','help desk'),('TS',3,'Desktop Support Technician','desktop support'),('TS',4,'Junior Service Desk Analyst','service desk'),
                ('SA',0,'Junior Systems Analyst','systems analyst'),('SA',1,'Associate Business Systems Analyst','business systems analyst'),
                ('SA',2,'IT Business Analyst Trainee','IT business analyst'),('SA',3,'Junior Requirements Analyst','requirements analyst'),('SA',4,'Functional Analyst (ERP) Trainee','functional analyst'),
                ('DA',0,'Junior Data Analyst','data analyst'),('DA',1,'Associate BI Analyst','BI analyst'),
                ('DA',2,'Reporting Analyst','reporting analyst'),('DA',3,'Junior Database Administrator','database administrator'),('DA',4,'Junior SQL Developer','SQL developer')
            ) t(p, k, title, kw) WHERE t.p = @code AND t.k = (@i + 1) % 5;

            SELECT @ref = @code + '-S' + RIGHT('00' + CAST(@i AS VARCHAR(3)), 3),
                   @portal = CHOOSE(1 + ((@i + 1) % 3), 'JobStreet', 'LinkedIn Philippines', 'Indeed'),
                   @rule   = CHOOSE(1 + ((@i + 1) % 3), 'fresh_graduate', 'max_2_years', 'entry_title'),
                   @emp    = CONCAT('Sample Employer ', @code, ' ', @i),
                   @acc    = DATEADD(DAY, @i % 28, '2026-08-03'), @pd = DATEADD(DAY, @i % 28, '2026-08-01'),
                   @bpo    = CASE WHEN @code = 'TS' AND @i % 4 = 0 THEN 1 ELSE 0 END;
            SET @file = 'sample/' + @ref + '.pdf';
            EXEC careerpath.sp_add_posting @ref, @code, @portal, @title, @kw, @rule, @emp, 'Quezon City', @acc, @pd, @file,
                 @bpo, 1, @id OUTPUT, 1;

            SELECT @codes = N'{', @codes2 = N'{', @seq = 1;
            WHILE @seq <= (SELECT COUNT(*) FROM careerpath.competencies WHERE pathway_id = @pid)
            BEGIN
                SET @ccode = @code + CAST(@seq AS CHAR(1));
                SET @prob = 0.95 - @seq * 0.12;                      -- earlier competencies are listed more often
                SET @v = CASE WHEN RAND() < @prob * 0.7 THEN 2 WHEN RAND() < @prob THEN 1 ELSE 0 END;
                SET @lvl = CASE WHEN @v = 0 OR RAND() < 0.4 THEN NULL ELSE CHOOSE(1 + CAST(FLOOR(RAND() * 5) AS INT), 2, 3, 3, 3, 4) END;
                SET @v2 = CASE WHEN RAND() < 0.9 THEN @v ELSE (@v + 1) % 3 END;
                SET @codes  += CASE WHEN @seq > 1 THEN N',' ELSE N'' END + CONCAT('"', @ccode, '":{"code":', @v,  ',"level":', COALESCE(CAST(@lvl AS VARCHAR(1)), 'null'), '}');
                SET @codes2 += CASE WHEN @seq > 1 THEN N',' ELSE N'' END + CONCAT('"', @ccode, '":{"code":', @v2, ',"level":', COALESCE(CAST(@lvl AS VARCHAR(1)), 'null'), '}');
                SET @seq += 1;
            END;
            SELECT @codes += N'}', @codes2 += N'}';
            EXEC careerpath.sp_code_posting @id, @c1, @codes;
            IF @i <= 5 EXEC careerpath.sp_code_posting @id, @c2, @codes2;
            SET @i += 1;
        END;
        SET @pid += 1;
    END;
END;
GO

-- D2. Synthetic respondents who complete Parts I to V.
CREATE PROCEDURE careerpath.sp_seed_demo_respondents @n INT = 60, @seed INT = 22
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @r FLOAT = RAND(@seed);
    DECLARE @i INT = 1, @acc INT, @uuid UNIQUEIDENTIFIER, @status VARCHAR(15), @strong INT, @ratings NVARCHAR(MAX), @grades NVARCHAR(MAX),
            @sus NVARCHAR(MAX), @items VARCHAR(200), @aid INT, @avg FLOAT, @email VARCHAR(150), @name VARCHAR(80), @job VARCHAR(12),
            @cid INT, @v INT, @cno INT, @cpath INT, @g VARCHAR(12), @k INT, @expert BIT, @gm SMALLINT, @gy SMALLINT;

    WHILE @i <= @n
    BEGIN
        SELECT @email = 'demo' + RIGHT('00' + CAST(@i AS VARCHAR(3)), 3) + '@demo.local', @name = CONCAT('Demo Respondent ', @i);
        EXEC careerpath.sp_register_account @email, @name, '$2y$10$3rD.ONqsAw1IXdARmcn9MOWF.kTrEGyWA4gIVpcdqbcLWJo8MDx7m', 'respondent', @acc OUTPUT, 1;
        SET @expert = CASE WHEN RAND() < 0.8 THEN 1 ELSE 0 END;
        EXEC careerpath.sp_give_consent @acc, 1, 1, @expert, @uuid OUTPUT, 1;
        UPDATE careerpath.respondents SET is_demo = 1 WHERE respondent_uuid = @uuid;

        SET @status = CASE WHEN @i % 3 = 0 THEN 'fresh_graduate' ELSE 'graduating' END;
        SET @strong = 1 + CAST(FLOOR(RAND() * 4) AS INT);
        SET @job = CASE WHEN @status = 'fresh_graduate' THEN
                        CHOOSE(CASE WHEN RAND() < 0.6 THEN @strong ELSE 1 + CAST(FLOOR(RAND() * 7) AS INT) END,
                               'SD', 'TS', 'SA', 'DA', 'other_it', 'non_it', 'not_working') END;
        SELECT @gm = 6, @gy = CASE WHEN @status = 'graduating' THEN 2027 ELSE 2026 END;
        EXEC careerpath.sp_save_demographics @uuid, @status, @gm, @gy, @job;

        SELECT @items = '', @k = 1;
        WHILE @k <= 20
        BEGIN
            IF RAND() < 0.35 SET @items += CASE WHEN @k <= 10 THEN 'C' + CAST(@k AS VARCHAR(2)) ELSE 'S' + CAST(@k - 10 AS VARCHAR(2)) END + ',';
            SET @k += 1;
        END;
        EXEC careerpath.sp_save_survey @uuid, @items, NULL, NULL;

        SELECT @ratings = N'{', @cid = 1;
        WHILE @cid <= 22
        BEGIN
            SET @cpath = (SELECT pathway_id FROM careerpath.competencies WHERE competency_id = @cid);
            SET @v = ROUND(2.4 + CASE WHEN @cpath = @strong THEN 1.3 ELSE 0 END + (RAND() - 0.5) * 2.2, 0);
            SET @v = CASE WHEN @v < 1 THEN 1 WHEN @v > 5 THEN 5 ELSE @v END;
            SET @ratings += CASE WHEN @cid > 1 THEN N',' ELSE N'' END
                          + CONCAT('"', (SELECT code FROM careerpath.competencies WHERE competency_id = @cid), '":', @v);
            SET @cid += 1;
        END;
        SET @ratings += N'}';
        EXEC careerpath.sp_save_self_ratings @uuid, @ratings;

        SELECT @grades = N'{', @cno = 1;
        WHILE @cno <= 17
        BEGIN
            SET @cpath = (SELECT MIN(c.pathway_id) FROM careerpath.course_competency_map m
                          JOIN careerpath.competencies c ON c.competency_id = m.competency_id
                          JOIN careerpath.courses co ON co.course_id = m.course_id WHERE co.course_no = @cno);
            SET @v = ROUND(4.5 - CASE WHEN @cpath = @strong THEN 2 ELSE 0 END + (RAND() - 0.5) * 4, 0);
            SET @v = CASE WHEN @v < 1 THEN 1 WHEN @v > 9 THEN 9 ELSE @v END;
            SET @g = CASE WHEN @cno = 17 AND (@status = 'graduating' OR RAND() < 0.5) THEN 'not_yet'
                          WHEN @cno = 11 AND RAND() < 0.4 THEN 'not_passed'
                          WHEN @cno IN (10, 16) AND @status = 'graduating' AND RAND() < 0.3 THEN 'not_yet'
                          ELSE CHOOSE(@v, '1.00', '1.25', '1.50', '1.75', '2.00', '2.25', '2.50', '2.75', '3.00') END;
            SET @grades += CASE WHEN @cno > 1 THEN N',' ELSE N'' END + CONCAT('"', @cno, '":"', @g, '"');
            SET @cno += 1;
        END;
        SET @grades += N'}';
        EXEC careerpath.sp_save_grades @uuid, @grades, 1;

        EXEC careerpath.sp_submit_assessment @uuid, @aid OUTPUT, 1;
        EXEC careerpath.sp_mark_results_viewed @uuid;

        SELECT @avg = 3.6 + (RAND() - 0.5), @sus = N'{', @k = 1;
        WHILE @k <= 11
        BEGIN
            SET @v = ROUND(CASE WHEN @k % 2 = 1 OR @k = 11 THEN @avg + RAND() - 0.3 ELSE 6 - @avg + RAND() - 0.7 END, 0);
            SET @v = CASE WHEN @v < 1 THEN 1 WHEN @v > 5 THEN 5 ELSE @v END;
            SET @sus += CASE WHEN @k > 1 THEN N',' ELSE N'' END + CONCAT('"', @k, '":', @v);
            SET @k += 1;
        END;
        SET @sus += N'}';
        EXEC careerpath.sp_save_sus @uuid, @sus;
        SET @i += 1;
    END;
END;
GO

-- D3. Six demo experts, the 30 profiles, and their blind ratings.
CREATE PROCEDURE careerpath.sp_seed_demo_validation @seed INT = 33
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @e INT = 1, @code VARCHAR(3), @band VARCHAR(5), @pw CHAR(2), @title VARCHAR(100), @sel INT, @r FLOAT;
    WHILE @e <= 6
    BEGIN
        SELECT @code = 'E' + CAST(@e AS VARCHAR(1)), @band = CHOOSE(1 + @e % 3, '3-5', '6-10', '10+'),
               @pw = CHOOSE(@e, 'SD', 'TS', 'SA', 'DA', 'SD', 'DA'), @title = CONCAT('Demo expert ', @e);
        EXEC careerpath.sp_register_expert @code, 1, @band, @pw, @title, 0, 1, 1;
        SET @e += 1;
    END;
    EXEC careerpath.sp_select_validation_profiles @seed, 6, 1, @sel OUTPUT, 1;

    SET @r = RAND(@seed);
    DECLARE @ex VARCHAR(3), @pc CHAR(3), @aid INT, @m1 FLOAT, @m2 FLOAT, @m3 FLOAT, @m4 FLOAT, @sd SMALLINT, @ts SMALLINT, @sa SMALLINT, @da SMALLINT;
    DECLARE cur CURSOR LOCAL FAST_FORWARD FOR
        SELECT ea.expert_code, ea.profile_code, a.assessment_id
        FROM careerpath.vw_expert_assignments ea
        JOIN careerpath.validation_profiles vp ON vp.profile_code = ea.profile_code
        JOIN careerpath.assessments a ON a.respondent_uuid = vp.respondent_uuid
        ORDER BY ea.expert_code, ea.profile_code;
    OPEN cur;
    FETCH NEXT FROM cur INTO @ex, @pc, @aid;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SELECT @m1 = AVG(CASE WHEN c.pathway_id = 1 THEN acs.c_score END), @m2 = AVG(CASE WHEN c.pathway_id = 2 THEN acs.c_score END),
               @m3 = AVG(CASE WHEN c.pathway_id = 3 THEN acs.c_score END), @m4 = AVG(CASE WHEN c.pathway_id = 4 THEN acs.c_score END)
        FROM careerpath.assessment_competency_scores acs JOIN careerpath.competencies c ON c.competency_id = acs.competency_id
        WHERE acs.assessment_id = @aid;
        SELECT @sd = ROUND(@m1 + (RAND() - 0.5) * 1.6, 0), @ts = ROUND(@m2 + (RAND() - 0.5) * 1.6, 0),
               @sa = ROUND(@m3 + (RAND() - 0.5) * 1.6, 0), @da = ROUND(@m4 + (RAND() - 0.5) * 1.6, 0);
        SELECT @sd = CASE WHEN @sd < 1 THEN 1 WHEN @sd > 5 THEN 5 ELSE @sd END, @ts = CASE WHEN @ts < 1 THEN 1 WHEN @ts > 5 THEN 5 ELSE @ts END,
               @sa = CASE WHEN @sa < 1 THEN 1 WHEN @sa > 5 THEN 5 ELSE @sa END, @da = CASE WHEN @da < 1 THEN 1 WHEN @da > 5 THEN 5 ELSE @da END;
        EXEC careerpath.sp_record_expert_rating @pc, @ex, @sd, @ts, @sa, @da;
        FETCH NEXT FROM cur INTO @ex, @pc, @aid;
    END;
    CLOSE cur; DEALLOCATE cur;
END;
GO

-- D4. Remove every demo record (run before real data collection).
CREATE PROCEDURE careerpath.sp_purge_demo_data
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    BEGIN TRAN;
    DELETE FROM careerpath.expert_ratings;
    DELETE FROM careerpath.expert_block_assignments;
    DELETE FROM careerpath.validation_selections;
    DELETE FROM careerpath.experts WHERE job_title LIKE 'Demo expert%';
    DELETE FROM careerpath.bootstrap_profile_stability;
    DELETE FROM careerpath.accounts WHERE account_id IN (SELECT account_id FROM careerpath.respondents WHERE is_demo = 1);
    DELETE FROM careerpath.accounts WHERE email LIKE '%@demo.local';
    -- Models built from sample postings are removed together with the postings
    -- (their locked flag is cleared first so the lock triggers allow it).
    DELETE FROM careerpath.assessments WHERE model_id IN (SELECT model_id FROM careerpath.model_versions WHERE uses_sample_data = 1);
    UPDATE careerpath.model_versions SET locked_at = NULL, is_active = 0 WHERE uses_sample_data = 1;
    DELETE FROM careerpath.model_versions WHERE uses_sample_data = 1;
    DELETE FROM careerpath.job_postings WHERE is_sample = 1;
    EXEC careerpath.sp_audit 'ALL', 'DELETE', 'demo purge';
    COMMIT;
END;
GO

-- Run the demo: postings -> model -> respondents -> validation -> bootstrap.
DECLARE @acc INT, @model INT, @run INT;
EXEC careerpath.sp_register_account 'researcher@demo.local', 'Demo Researcher',
     '$2y$10$8KuE9dQpccLuYGnjMpFY8O9Ugfsx1w2v..7oSMovFFsl/.usejf8e', 'researcher', @acc OUTPUT, 1;
EXEC careerpath.sp_seed_sample_postings;
EXEC careerpath.sp_build_model 'DEMO model from sample postings', 1, @model OUTPUT, 1;
EXEC careerpath.sp_seed_demo_respondents;
EXEC careerpath.sp_seed_demo_validation;
EXEC careerpath.sp_run_bootstrap @model, 200, 50, @run OUTPUT, 1;
GO

-- Descriptions of the demo procedures (shown in the data dictionary).
EXEC sys.sp_addextendedproperty N'MS_Description', N'Demo only: creates flagged sample postings for the defense.', N'SCHEMA', N'careerpath', N'PROCEDURE', N'sp_seed_sample_postings';
EXEC sys.sp_addextendedproperty N'MS_Description', N'Demo only: creates flagged synthetic respondents.', N'SCHEMA', N'careerpath', N'PROCEDURE', N'sp_seed_demo_respondents';
EXEC sys.sp_addextendedproperty N'MS_Description', N'Demo only: creates sample experts, a selection and ratings.', N'SCHEMA', N'careerpath', N'PROCEDURE', N'sp_seed_demo_validation';
EXEC sys.sp_addextendedproperty N'MS_Description', N'Removes every demo record and sample posting before real data collection.', N'SCHEMA', N'careerpath', N'PROCEDURE', N'sp_purge_demo_data';
GO
