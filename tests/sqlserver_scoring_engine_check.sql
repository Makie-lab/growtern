/* =============================================================================
   Scoring engine check (Section 3.5, Phase 1 Step 6) — SQL Server version
   Runs test profiles through the real stored procedures, compares every
   result with values computed by hand from the formulas of Section 3.6.6 (to
   three decimal places), then deletes the test accounts it created.
   (The procedures use XACT_ABORT, so expected errors would doom an outer
   transaction; the test cleans up instead of rolling back.)
   Needs an active, unlocked-or-locked model (install with the demo data).
     sqlcmd -S localhost -U sa -P <password> -C -d careerpath -i tests/sqlserver_scoring_engine_check.sql
   ========================================================================== */
SET NOCOUNT ON;
SET XACT_ABORT OFF;
DELETE FROM careerpath.accounts WHERE email LIKE '%@test.local';

DECLARE @results TABLE (test VARCHAR(90), passed BIT, detail NVARCHAR(400));
DECLARE @model INT = careerpath.fn_active_model();
DECLARE @acc INT, @u UNIQUEIDENTIFIER, @aid INT, @txt NVARCHAR(400), @ok BIT;
DECLARE @all1 NVARCHAR(MAX) = (SELECT N'{' + STRING_AGG(CONCAT('"', code, '":1'), ',') + N'}' FROM careerpath.competencies);
DECLARE @all3 NVARCHAR(MAX) = REPLACE(@all1, ':1', ':3');
DECLARE @all4 NVARCHAR(MAX) = REPLACE(@all1, ':1', ':4');
DECLARE @all5 NVARCHAR(MAX) = REPLACE(@all1, ':1', ':5');
DECLARE @g_not_yet NVARCHAR(MAX) = (SELECT N'{' + STRING_AGG(CONCAT('"', course_no, '":"not_yet"'), ',') + N'}' FROM careerpath.courses);
DECLARE @g_100 NVARCHAR(MAX) = REPLACE(@g_not_yet, 'not_yet', '1.00');
DECLARE @g_300 NVARCHAR(MAX) = REPLACE(@g_not_yet, 'not_yet', '3.00');
DECLARE @g_np  NVARCHAR(MAX) = REPLACE(@g_not_yet, 'not_yet', 'not_passed');

-- T1. all 1s, no grades: C = 1, S_p = 1 for AHP/DR/EW; RF = 100·Σ w·min(1/R, 1); straight-line flag.
EXEC careerpath.sp_register_account 't1@test.local', 't1', 'x', 'respondent', @acc OUTPUT, 1;
EXEC careerpath.sp_give_consent @acc, 1, 1, 0, @u OUTPUT, 1;
EXEC careerpath.sp_save_demographics @u, 'graduating', 6, 2027, NULL;
EXEC careerpath.sp_save_survey @u, 'C1', NULL, NULL;
EXEC careerpath.sp_save_self_ratings @u, @all1;
EXEC careerpath.sp_save_grades @u, @g_not_yet, 1;
EXEC careerpath.sp_submit_assessment @u, @aid OUTPUT, 1;
INSERT INTO @results SELECT 'T1 all-1 ratings: S_p = 1.000 for AHP/DR/EW',
    CASE WHEN MAX(ABS(match_score - 1)) < 0.0005 THEN 1 ELSE 0 END, NULL
    FROM careerpath.assessment_pathway_scores WHERE assessment_id = @aid AND method IN ('AHP', 'DR', 'EW');
INSERT INTO @results SELECT 'T1 all-1 ratings: RF_p = 100·Σ w·min(1/R,1)',
    CASE WHEN MAX(ABS(s.requirement_fit - x.rf)) < 0.0005 THEN 1 ELSE 0 END, NULL
    FROM careerpath.assessment_pathway_scores s
    JOIN (SELECT c.pathway_id, 100 * SUM(mw.ahp_weight * CASE WHEN 1.0 / mw.required_level < 1 THEN 1.0 / mw.required_level ELSE 1 END) AS rf
          FROM careerpath.model_weights mw JOIN careerpath.competencies c ON c.competency_id = mw.competency_id
          WHERE mw.model_id = @model GROUP BY c.pathway_id) x ON x.pathway_id = s.pathway_id
    WHERE s.assessment_id = @aid AND s.method = 'AHP';
INSERT INTO @results SELECT 'T1 all-1 ratings are flagged as straight-line', is_straightline, NULL FROM careerpath.assessments WHERE assessment_id = @aid;

-- T2. all 5s with all 1.00 grades: S_p = 5, RF_p = 100, no gaps.
EXEC careerpath.sp_register_account 't2@test.local', 't2', 'x', 'respondent', @acc OUTPUT, 1;
EXEC careerpath.sp_give_consent @acc, 1, 1, 0, @u OUTPUT, 1;
EXEC careerpath.sp_save_demographics @u, 'fresh_graduate', 6, 2026, NULL;
EXEC careerpath.sp_save_survey @u, '', NULL, NULL;
EXEC careerpath.sp_save_self_ratings @u, @all5;
EXEC careerpath.sp_save_grades @u, @g_100, 1;
EXEC careerpath.sp_submit_assessment @u, @aid OUTPUT, 1;
INSERT INTO @results SELECT 'T2 all-5 + grade 1.00: S_p = 5.000, RF_p = 100%',
    CASE WHEN MAX(ABS(match_score - 5)) < 0.0005 AND MAX(CASE WHEN method = 'AHP' THEN ABS(requirement_fit - 100) ELSE 0 END) < 0.0005 THEN 1 ELSE 0 END, NULL
    FROM careerpath.assessment_pathway_scores WHERE assessment_id = @aid;
INSERT INTO @results SELECT 'T2 all-5: no competency gaps',
    CASE WHEN NOT EXISTS (SELECT 1 FROM careerpath.vw_top_gaps WHERE assessment_id = @aid) THEN 1 ELSE 0 END, NULL;

-- T3. rating 3 and every grade 3.00 (score 1.0): C = (3+1)/2 = 2 where mapped, 3 where not.
EXEC careerpath.sp_register_account 't3@test.local', 't3', 'x', 'respondent', @acc OUTPUT, 1;
EXEC careerpath.sp_give_consent @acc, 1, 1, 0, @u OUTPUT, 1;
EXEC careerpath.sp_save_demographics @u, 'fresh_graduate', 6, 2026, NULL;
EXEC careerpath.sp_save_survey @u, 'C1', NULL, NULL;
EXEC careerpath.sp_save_self_ratings @u, @all3;
EXEC careerpath.sp_save_grades @u, @g_300, 1;
EXEC careerpath.sp_submit_assessment @u, @aid OUTPUT, 1;
INSERT INTO @results SELECT 'T3 grade 3.00 -> 1.0, C = (A+G)/2 only for mapped competencies',
    CASE WHEN MAX(ABS(acs.c_score - CASE WHEN m.competency_id IS NOT NULL THEN 2 ELSE 3 END)) < 0.0005 THEN 1 ELSE 0 END, NULL
    FROM careerpath.assessment_competency_scores acs
    LEFT JOIN (SELECT DISTINCT competency_id FROM careerpath.course_competency_map) m ON m.competency_id = acs.competency_id
    WHERE acs.assessment_id = @aid;

-- T4. "Did not pass or not taken" is left out of G (not counted as a weakness).
EXEC careerpath.sp_register_account 't4@test.local', 't4', 'x', 'respondent', @acc OUTPUT, 1;
EXEC careerpath.sp_give_consent @acc, 1, 1, 0, @u OUTPUT, 1;
EXEC careerpath.sp_save_demographics @u, 'fresh_graduate', 6, 2026, NULL;
EXEC careerpath.sp_save_survey @u, 'C1', NULL, NULL;
EXEC careerpath.sp_save_self_ratings @u, @all4;
EXEC careerpath.sp_save_grades @u, @g_np, 1;
EXEC careerpath.sp_submit_assessment @u, @aid OUTPUT, 1;
INSERT INTO @results SELECT 'T4 all courses not passed: C = A, G is NULL',
    CASE WHEN MAX(ABS(c_score - 4)) < 0.0005 AND COUNT(g_score) = 0 THEN 1 ELSE 0 END, NULL
    FROM careerpath.assessment_competency_scores WHERE assessment_id = @aid;

-- T5. Equal-weight tie: every pathway has the same EW score, ranks all 2.5.
INSERT INTO @results SELECT 'T5 tied scores get the average rank (2.5 each)',
    CASE WHEN MIN(pathway_rank) = 2.5 AND MAX(pathway_rank) = 2.5 THEN 1 ELSE 0 END, NULL
    FROM careerpath.vw_method_ranks WHERE assessment_id = @aid AND method = 'EW';

-- T6 to T8. The filled-in sample P03 of Questionnaire C, Section 6.
EXEC careerpath.sp_register_account 'p03@test.local', 'p03', 'x', 'respondent', @acc OUTPUT, 1;
EXEC careerpath.sp_give_consent @acc, 1, 1, 0, @u OUTPUT, 1;
EXEC careerpath.sp_save_demographics @u, 'graduating', 6, 2027, NULL;
EXEC careerpath.sp_save_survey @u, 'C1', NULL, NULL;
EXEC careerpath.sp_save_self_ratings @u, N'{"SD1":5,"SD2":4,"SD3":4,"SD4":4,"SD5":3,"SD6":3,"TS1":3,"TS2":2,"TS3":3,"TS4":2,"TS5":3,"TS6":2,
                                           "SA1":4,"SA2":3,"SA3":2,"SA4":2,"SA5":4,"DA1":3,"DA2":3,"DA3":2,"DA4":2,"DA5":2}';
EXEC careerpath.sp_save_grades @u, N'{"1":"1.50","2":"1.75","3":"1.50","4":"2.00","5":"1.25","6":"1.75","7":"1.75","8":"1.75","9":"2.00",
                                     "10":"1.50","11":"not_passed","12":"2.00","13":"2.25","14":"2.50","15":"2.75","16":"2.25","17":"not_yet"}', 1;
EXEC careerpath.sp_submit_assessment @u, @aid OUTPUT, 1;

-- Hand computation: SD1 = (5 + (4+3+4+3)/4)/2 = 4.250; SD2 = (4 + (4+3+3)/3)/2 = 3.667;
-- TS4 = (2 + (2+1)/2)/2 = 1.750; SA1 = (4 + 4)/2 = 4.000 (course 11 left out); DA4 = (2 + 2)/2 = 2.000.
SET @txt = (SELECT STRING_AGG(c.code + '=' + FORMAT(acs.c_score, '0.000'), ' ') WITHIN GROUP (ORDER BY c.competency_id)
            FROM careerpath.assessment_competency_scores acs JOIN careerpath.competencies c ON c.competency_id = acs.competency_id
            WHERE acs.assessment_id = @aid AND c.code IN ('SD1', 'SD2', 'TS4', 'SA1', 'DA4'));
INSERT INTO @results VALUES ('T6 P03 composite scores match the hand calculation',
    CASE WHEN @txt = 'SD1=4.250 SD2=3.667 TS4=1.750 SA1=4.000 DA4=2.000' THEN 1 ELSE 0 END, @txt);

-- EW means: SD 21.917/6 = 3.653, TS 14.75/6 = 2.458, SA 16.5/5 = 3.300, DA 12/5 = 2.400
SET @txt = (SELECT STRING_AGG(FORMAT(match_score, '0.000'), ' ') WITHIN GROUP (ORDER BY pathway_id)
            FROM careerpath.assessment_pathway_scores WHERE assessment_id = @aid AND method = 'EW');
INSERT INTO @results VALUES ('T7 P03 equal-weight scores = 3.653 2.458 3.300 2.400', CASE WHEN @txt = '3.653 2.458 3.300 2.400' THEN 1 ELSE 0 END, @txt);

SET @txt = (SELECT STRING_AGG(CAST(CAST(pathway_rank AS FLOAT) AS VARCHAR(5)), ' ') WITHIN GROUP (ORDER BY pathway_id)
            FROM careerpath.vw_method_ranks WHERE assessment_id = @aid AND method = 'EW');
INSERT INTO @results VALUES ('T8 P03 equal-weight ranks = 1 3 2 4 (paper prints 1 2 3 4)', CASE WHEN @txt = '1 3 2 4' THEN 1 ELSE 0 END, @txt);

-- T9. Spearman of expert ranks (1 4 2 3) with EW ranks (1 3 2 4) = 1 - 2/10 = 0.80.
SELECT @txt = CAST(ROUND((4 * SUM(x * y) - SUM(x) * SUM(y)) / SQRT((4 * SUM(x * x) - SUM(x) * SUM(x)) * (4 * SUM(y * y) - SUM(y) * SUM(y))), 6) AS VARCHAR(20))
FROM (VALUES (1.0, 1.0), (4.0, 3.0), (2.0, 2.0), (3.0, 4.0)) v(x, y);
INSERT INTO @results VALUES ('T9 rho(expert 1 4 2 3, EW 1 3 2 4) = 0.80 (paper prints 0.40)', CASE WHEN @txt = '0.8' THEN 1 ELSE 0 END, @txt);

-- T10. Answers are frozen after submission (procedure guard).
BEGIN TRY
    EXEC careerpath.sp_save_self_ratings @u, @all1;
    INSERT INTO @results VALUES ('T10 answers cannot change after submission', 0, 'update was allowed');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT INTO @results VALUES ('T10 answers cannot change after submission', 1, ERROR_MESSAGE());
END CATCH;

-- T10b. Trigger also blocks a direct table update.
BEGIN TRY
    UPDATE careerpath.self_ratings SET rating = 1 WHERE respondent_uuid = @u;
    INSERT INTO @results VALUES ('T10b trigger blocks direct edits after submission', 0, 'update was allowed');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT INTO @results VALUES ('T10b trigger blocks direct edits after submission', 1, ERROR_MESSAGE());
END CATCH;

-- T11. SUS is refused before the results are viewed.
BEGIN TRY
    EXEC careerpath.sp_save_sus @u, N'{"1":4,"2":2,"3":4,"4":2,"5":4,"6":2,"7":4,"8":2,"9":4,"10":2,"11":4}';
    INSERT INTO @results VALUES ('T11 Part V only after viewing results', 0, 'SUS was accepted');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT INTO @results VALUES ('T11 Part V only after viewing results', 1, ERROR_MESSAGE());
END CATCH;

-- T12. SUS formula: 4,2,4,2,... gives 75 (Part V example).
EXEC careerpath.sp_mark_results_viewed @u;
EXEC careerpath.sp_save_sus @u, N'{"1":4,"2":2,"3":4,"4":2,"5":4,"6":2,"7":4,"8":2,"9":4,"10":2,"11":4}';
INSERT INTO @results VALUES ('T12 SUS example = 75', CASE WHEN careerpath.fn_sus_score(@u) = 75 THEN 1 ELSE 0 END, CAST(careerpath.fn_sus_score(@u) AS VARCHAR(10)));

-- T13. AHP conversion: equal F gives equal weights and CR = 0;
--      F = 50,40,30,20,10,5 gives the same weights and CR as the PostgreSQL version.
CREATE TABLE #ahp_f (grp INT, pathway_id SMALLINT, competency_id SMALLINT, seq SMALLINT, f INT);
CREATE TABLE #ahp_cells (grp INT, pathway_id SMALLINT, row_c SMALLINT, col_c SMALLINT, ratio DECIMAL(12,2), a FLOAT);
CREATE TABLE #ahp_w (grp INT, pathway_id SMALLINT, competency_id SMALLINT, w FLOAT);
CREATE TABLE #ahp_stats (grp INT, pathway_id SMALLINT, n INT, lambda_max FLOAT, ci FLOAT, cr FLOAT);
INSERT INTO #ahp_f VALUES (1, 3, 13, 1, 10), (1, 3, 14, 2, 10), (1, 3, 15, 3, 10), (1, 3, 16, 4, 10), (1, 3, 17, 5, 10),
                          (2, 1, 1, 1, 50), (2, 1, 2, 2, 40), (2, 1, 3, 3, 30), (2, 1, 4, 4, 20), (2, 1, 5, 5, 10), (2, 1, 6, 6, 5);
EXEC careerpath.sp_compute_ahp;
INSERT INTO @results SELECT 'T13 equal F(i) -> equal weights, CR = 0',
    CASE WHEN MAX(ABS(w.w - 0.2)) < 1e-9 AND MAX(ABS(s.cr)) < 1e-9 THEN 1 ELSE 0 END, NULL
    FROM #ahp_w w JOIN #ahp_stats s ON s.grp = w.grp WHERE w.grp = 1;
SET @txt = (SELECT STRING_AGG(FORMAT(w, '0.00000'), ' ') WITHIN GROUP (ORDER BY competency_id) FROM #ahp_w WHERE grp = 2)
         + ' CR=' + (SELECT FORMAT(cr, '0.00000') FROM #ahp_stats WHERE grp = 2);
INSERT INTO @results VALUES ('T13b F = 50..5: weights and CR equal the PostgreSQL result',
    CASE WHEN @txt = '0.32485 0.29536 0.18367 0.11243 0.05585 0.02784 CR=0.02158' THEN 1 ELSE 0 END, @txt);

-- T14. Table 3.6 boundaries.
INSERT INTO @results VALUES ('T14 Saaty bins: 1.24->1, 1.25->2, 2.99->4, 3.00->5, 8.50->9',
    CASE WHEN careerpath.fn_saaty_value(1.24) = 1 AND careerpath.fn_saaty_value(1.25) = 2 AND careerpath.fn_saaty_value(2.99) = 4
          AND careerpath.fn_saaty_value(3.00) = 5 AND careerpath.fn_saaty_value(8.50) = 9 THEN 1 ELSE 0 END, NULL);

-- T15. CHECK constraint rejects a senior title (inclusion rule 3).
BEGIN TRY
    DECLARE @pid INT;
    EXEC careerpath.sp_add_posting 'X-SENIOR', 'SD', 'JobStreet', 'Senior Developer', 'software developer', 'fresh_graduate',
         'X Corp', NULL, '2026-08-01', NULL, 'x.pdf', 0, 0, @pid OUTPUT, 1;
    INSERT INTO @results VALUES ('T15 CHECK rejects "Senior" in a posting title', 0, 'insert was allowed');
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK;
    INSERT INTO @results VALUES ('T15 CHECK rejects "Senior" in a posting title', 1, ERROR_MESSAGE());
END CATCH;

SELECT CASE WHEN passed = 1 THEN 'PASS' ELSE 'FAIL' END AS result, test, detail FROM @results;
SELECT SUM(CAST(passed AS INT)) AS passed, COUNT(*) AS total FROM @results;
DELETE FROM careerpath.accounts WHERE email LIKE '%@test.local';
DROP TABLE #ahp_f, #ahp_cells, #ahp_w, #ahp_stats;
